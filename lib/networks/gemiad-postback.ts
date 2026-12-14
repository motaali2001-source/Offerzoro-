import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { writePostbackLog } from "@/lib/postback/log"
import { GEMIAD, gemiAdSecretValid, getGemiAdSettings } from "@/lib/networks/gemiad"

/**
 * GemiAd postback → OfferZoro conversion.
 * Our click ID is the [USER_ID] in the offer link, so it comes back as the
 * user ID. Names are read flexibly (userId / user_id / subId …, offerId,
 * eventId, payout / revenue, transactionId / transId, status). A reversal
 * (status 0/2/rejected/chargeback/reversed or a negative payout) undoes the
 * conversion. The converted offer must be the clicked one. Answers "1".
 */

export interface GemiAdResult {
  status: number
  body: string
  outcome: string
  message: string
  match?: string | null
}

const SECRET_KEYS = ["token", "key", "secret", "hash", "signature", "sig", "apikey", "api_key"]
const REVERSE = /^(0|-1|rejected?|reversed?|reversal|charge[_ -]?back|cancel+ed|fraud|declined?|refund(ed)?)$/i

const getter = (sp: URLSearchParams) => {
  const m = new Map<string, string[]>()
  for (const [k, v] of sp.entries()) m.set(k.toLowerCase(), [...(m.get(k.toLowerCase()) ?? []), v])
  return (...keys: string[]) => {
    for (const k of keys) {
      for (const v of m.get(k.toLowerCase()) ?? []) {
        const t = v.trim()
        if (t && !/^[\[{].*[\]}]$/.test(t)) return t
      }
    }
    return null
  }
}

async function clickedOffer(clickId: string): Promise<{ source: string | null; externalId: string | null; events: number } | null> {
  const r = (await db.execute(sql`
    select o."externalSource" as source, o."externalId" as external_id, jsonb_array_length(coalesce(o."conversionEvents", '[]'::jsonb)) as events
    from "click" c left join "offer" o on o."id" = c."offerId" where c."clickId" = ${clickId}
    union all
    select o."externalSource", o."externalId", jsonb_array_length(coalesce(o."conversionEvents", '[]'::jsonb))
    from "offerwall_click" c left join "offer" o on o."id" = c."offerId" where c."clickId" = ${clickId}
    limit 1
  `)) as { rows?: Record<string, unknown>[] }
  const row = r.rows?.[0]
  if (!row) return null
  return { source: (row.source as string | null) ?? null, externalId: row.external_id == null ? null : String(row.external_id), events: Number(row.events ?? 0) }
}

const redacted = (sp: URLSearchParams) => new URLSearchParams([...sp.entries()].filter(([k]) => !SECRET_KEYS.includes(k.toLowerCase()))).toString()

export async function handleGemiAdPostback(sp: URLSearchParams, opts: { callerIp: string | null; dryRun?: boolean }): Promise<GemiAdResult> {
  const ctx: PostbackContext = { source: "network", networkSlug: GEMIAD, callerIp: opts.callerIp, dryRun: opts.dryRun }
  const refuse = async (status: number, message: string): Promise<GemiAdResult> => {
    if (!opts.dryRun) await logRejectedPostback(sp, ctx, status, message)
    return { status, body: "0", outcome: status === 401 || status === 403 ? "auth-failed" : "invalid", message }
  }
  const settle = async (outcome: "ignored" | "blocked", message: string): Promise<GemiAdResult> => {
    if (!opts.dryRun) {
      await writePostbackLog({ source: `network:${GEMIAD}`, query: redacted(sp), ip: opts.callerIp, outcome, matchedBy: null, message, conversionId: null, affiliateId: null, clickId: null, httpStatus: 200 })
    }
    return { status: 200, body: "1", outcome, message }
  }

  const settings = await getGemiAdSettings()
  if (!settings) return refuse(503, "GemiAd isn't connected in Networks")
  if (!opts.dryRun && !(await hasValidInboundToken(sp))) return refuse(401, "Invalid or missing token")

  const get = getter(sp)
  const userId = get("userId", "user_id", "uid", "subId", "sub_id", "clickId", "click_id")
  const offerId = get("offerId", "offer_id", "oid")
  const payoutRaw = get("payout", "revenue", "payout_usd", "usd", "amount")
  const transId = get("transactionId", "transaction_id", "transId", "trans_id", "txid", "conversionId", "conversion_id")
  if (!userId) return refuse(400, "Missing user ID (userId)")
  if (
    settings.postbackSecret &&
    !opts.dryRun &&
    !gemiAdSecretValid({ secret: get("secret", "key", "postbackSecret"), hash: get("hash", "signature", "sig"), userId, offerId: offerId ?? "", payout: payoutRaw ?? "", transId: transId ?? "" }, settings.postbackSecret)
  ) {
    return refuse(403, "Postback secret / hash does not match (check the Postback Secret in Networks → GemiAd)")
  }

  const clicked = await clickedOffer(userId)
  if (!clicked) return settle("ignored", "user ID is not an OfferZoro click (a GemiAd test?). Logged, nothing recorded.")

  const payout = payoutRaw !== null && Number.isFinite(Number(payoutRaw)) ? Number(payoutRaw) : null
  const status = get("status", "state")
  const reversal = (payout !== null && payout < 0) || (!!status && REVERSE.test(status))
  if (!reversal && clicked.source === GEMIAD && clicked.externalId && offerId && clicked.externalId !== offerId) {
    return settle("blocked", `Offer mismatch: the user clicked GemiAd offer ${clicked.externalId} but converted on ${offerId}. Not paid.`)
  }
  if (!reversal && clicked.source && clicked.source !== GEMIAD) {
    return settle("blocked", `Offer mismatch: the click was on a ${clicked.source} offer, not a GemiAd one. Not paid.`)
  }

  const out = new URLSearchParams()
  out.set("click_id", userId)
  if (offerId) out.set("offer_id", offerId)
  if (payout !== null && payout !== 0) out.set("payout", String(Math.abs(payout)))
  const eventId = get("eventId", "event_id", "goal", "goalId")
  const eventName = get("eventName", "event_name", "event", "action")
  if (eventId) {
    out.set("event_id", eventId)
    if (clicked.events > 1) out.set("is_multi", "1")
  }
  if (eventName) out.set("event_name", eventName)
  const offerName = get("offerName", "offer_name")
  if (offerName) out.set("offer_name", offerName)
  if (transId) out.set("txid", transId)
  if (reversal) out.set("status", "reversed")
  const ip = get("ip", "userIp", "user_ip")
  if (ip) out.set("gemiad_user_ip", ip)
  const reward = get("reward", "points", "currency")
  if (reward) out.set("gemiad_reward", reward)
  out.set("network", GEMIAD)

  const r = await processPostback(out, ctx)
  const handled = r.httpStatus === 200
  const message = String((r.body as Record<string, unknown>).message ?? (handled ? "OK" : "Not recorded"))
  return { status: handled ? 200 : r.httpStatus, body: handled ? "1" : "0", outcome: r.outcome, message, match: r.plan ? `${r.plan.match}${r.plan.matchedBy ? ` by ${r.plan.matchedBy}` : ""}` : null }
}
