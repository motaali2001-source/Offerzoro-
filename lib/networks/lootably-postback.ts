import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { writePostbackLog } from "@/lib/postback/log"
import { getLootablySettings, LOOTABLY, lootablyHashValid } from "@/lib/networks/lootably"

/**
 * Lootably postback → OfferZoro conversion.
 * - userID is our click ID (we put it in the offer link's {userID}).
 * - hash = sha256(userID + ip + revenue + currencyReward + Postback Secret) must match.
 * - status "1" completed, "0" chargeback (undoes the conversion).
 * - Multistep offers: one postback per goal (goalID), each its own conversion.
 * - The completed offer must be the one the user clicked.
 * - Lootably wants the body "1"; anything else is a failure (it retries if set up to).
 */

export interface LootablyResult {
  status: number
  body: string
  outcome: string
  message: string
  match?: string | null
}

const SECRET_KEYS = ["token", "key", "secret", "hash"]

const getter = (sp: URLSearchParams) => {
  const m = new Map<string, string[]>()
  for (const [k, v] of sp.entries()) m.set(k.toLowerCase(), [...(m.get(k.toLowerCase()) ?? []), v])
  return (...keys: string[]) => {
    for (const k of keys) {
      for (const v of m.get(k.toLowerCase()) ?? []) {
        if (!/^[\[{].*[\]}]$/.test(v.trim())) return v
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

export async function handleLootablyPostback(sp: URLSearchParams, opts: { callerIp: string | null; dryRun?: boolean }): Promise<LootablyResult> {
  const ctx: PostbackContext = { source: "network", networkSlug: LOOTABLY, callerIp: opts.callerIp, dryRun: opts.dryRun }
  const refuse = async (status: number, message: string): Promise<LootablyResult> => {
    if (!opts.dryRun) await logRejectedPostback(sp, ctx, status, message)
    return { status, body: message, outcome: status === 401 || status === 403 ? "auth-failed" : "invalid", message }
  }
  const settle = async (outcome: "ignored" | "blocked", message: string): Promise<LootablyResult> => {
    if (!opts.dryRun) {
      await writePostbackLog({ source: `network:${LOOTABLY}`, query: redacted(sp), ip: opts.callerIp, outcome, matchedBy: null, message, conversionId: null, affiliateId: null, clickId: null, httpStatus: 200 })
    }
    return { status: 200, body: "1", outcome, message }
  }

  const settings = await getLootablySettings()
  if (!settings) return refuse(503, "Lootably isn't connected in Networks")
  if (!opts.dryRun && !(await hasValidInboundToken(sp))) return refuse(401, "Invalid or missing token")

  const get = getter(sp)
  // Raw values (the hash is over exactly what Lootably sent).
  const userId = get("userID", "user_id") ?? ""
  const ip = get("ip", "userIP") ?? ""
  const revenue = get("revenue") ?? ""
  const reward = get("currencyReward", "reward") ?? ""
  if (!userId) return refuse(400, "Missing userID")
  if (!settings.postbackSecret) return refuse(503, "Add the Postback Secret in Networks → Lootably, so postbacks can be checked")
  if (!lootablyHashValid({ userId, ip, revenue, currencyReward: reward, hash: get("hash") }, settings.postbackSecret)) {
    return refuse(403, "Hash does not match (check the Postback Secret in Networks → Lootably)")
  }

  const clicked = await clickedOffer(userId)
  if (!clicked) return settle("ignored", "Hash OK, but userID is not an OfferZoro click (a Lootably test?). Logged, nothing recorded.")

  const status = (get("status") ?? "1").trim()
  const reversal = status === "0" || /^(chargeback|reversed?|rejected?)$/i.test(status)
  const offerId = get("offerID", "offer_id")
  if (!reversal && clicked.source === LOOTABLY && clicked.externalId && offerId && clicked.externalId !== offerId) {
    return settle("blocked", `Offer mismatch: the user clicked Lootably offer ${clicked.externalId} but completed ${offerId}. Not paid.`)
  }
  if (!reversal && clicked.source && clicked.source !== LOOTABLY) {
    return settle("blocked", `Offer mismatch: the click was on a ${clicked.source} offer, not a Lootably one. Not paid.`)
  }

  const out = new URLSearchParams()
  out.set("click_id", userId)
  if (offerId) out.set("offer_id", offerId)
  const rev = Number(revenue)
  if (Number.isFinite(rev) && rev > 0) out.set("payout", String(rev))
  const goalId = get("goalID", "goal_id")
  const goalName = get("goalName")
  if (goalId) {
    out.set("event_id", goalId)
    if (clicked.events > 1) out.set("is_multi", "1")
  }
  if (goalName) out.set("event_name", goalName)
  const offerName = get("offerName")
  if (offerName) out.set("offer_name", offerName)
  const txid = get("transactionID", "transaction_id")
  if (txid) out.set("txid", txid)
  if (reversal) out.set("status", "reversed")
  if (ip) out.set("lootably_user_ip", ip)
  if (reward) out.set("lootably_currency_reward", reward)
  out.set("network", LOOTABLY)

  const r = await processPostback(out, ctx)
  const handled = r.httpStatus === 200
  const message = String((r.body as Record<string, unknown>).message ?? (handled ? "OK" : "Not recorded"))
  return { status: handled ? 200 : r.httpStatus, body: handled ? "1" : message, outcome: r.outcome, message, match: r.plan ? `${r.plan.match}${r.plan.matchedBy ? ` by ${r.plan.matchedBy}` : ""}` : null }
}
