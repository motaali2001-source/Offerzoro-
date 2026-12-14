import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { writePostbackLog } from "@/lib/postback/log"
import { getLootablySettings, LOOTABLY, lootablyHashValid, lootablyWebhookSecretValid } from "@/lib/networks/lootably"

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

// ------------------------------------------------------ conversion webhooks --

export interface LootablyWebhook {
  event?: string
  data?: {
    placementID?: string
    userID?: string
    transactionID?: string
    conversionTime?: string
    ip?: string
    countryCode?: string
    offerName?: string
    offerID?: string
    revenue?: number | string
    currencyReward?: number | string
    offerType?: string
    goalID?: string | null
    goalDescription?: string | null
    multistepOfferPercentageComplete?: number
    extraSubIDs?: Record<string, string | null>
  }
}

/**
 * Lootably Conversion Webhook (POST, JSON) → OfferZoro conversion. An
 * alternative to the postback; both can be on, the same conversion is only
 * counted once (same transactionID).
 * - The x-lootably-webhook-secret header must equal the saved Webhook Secret.
 * - event "approved" credits, "rejected" undoes (or refuses), "pending"
 *   waits for "approved" unless "credit pending" is on.
 * - Any 2xx acknowledges; Lootably retries up to five times otherwise.
 */
export async function handleLootablyWebhook(
  body: LootablyWebhook,
  headers: { secret: string | null; type: string | null; id: string | null },
  opts: { callerIp: string | null; token: URLSearchParams; dryRun?: boolean },
): Promise<LootablyResult> {
  const d = body.data ?? {}
  const logQuery = new URLSearchParams(
    Object.entries({ event: body.event ?? headers.type ?? "", webhook_id: headers.id ?? "", userID: d.userID ?? "", transactionID: d.transactionID ?? "", offerID: d.offerID ?? "", goalID: d.goalID ?? "", revenue: String(d.revenue ?? "") }).filter(([, v]) => v),
  )
  const ctx: PostbackContext = { source: "network", networkSlug: LOOTABLY, callerIp: opts.callerIp, dryRun: opts.dryRun }
  const refuse = async (status: number, message: string): Promise<LootablyResult> => {
    if (!opts.dryRun) await logRejectedPostback(logQuery, ctx, status, `Webhook: ${message}`)
    return { status, body: message, outcome: status === 401 || status === 403 ? "auth-failed" : "invalid", message }
  }
  const settle = async (outcome: "ignored" | "blocked", message: string): Promise<LootablyResult> => {
    if (!opts.dryRun) {
      await writePostbackLog({ source: `network:${LOOTABLY}`, query: logQuery.toString(), ip: opts.callerIp, outcome, matchedBy: null, message: `Webhook: ${message}`, conversionId: null, affiliateId: null, clickId: null, httpStatus: 200 })
    }
    return { status: 200, body: "OK", outcome, message }
  }

  const settings = await getLootablySettings()
  if (!settings) return refuse(503, "Lootably isn't connected in Networks")
  if (!opts.dryRun && !(await hasValidInboundToken(opts.token))) return refuse(401, "Invalid or missing token")
  if (!settings.webhookSecret) return refuse(503, "Add the Webhook Secret in Networks → Lootably, so webhooks can be checked")
  if (!opts.dryRun && !lootablyWebhookSecretValid(headers.secret, settings.webhookSecret)) return refuse(403, "x-lootably-webhook-secret does not match the saved Webhook Secret")
  if (d.placementID && settings.placementId && d.placementID !== settings.placementId) {
    return settle("ignored", `For placement ${d.placementID}, not the connected one (${settings.placementId}). Nothing recorded.`)
  }

  const event = String(body.event ?? headers.type ?? "").toLowerCase()
  if (!["approved", "pending", "rejected"].includes(event)) return refuse(400, `Unknown event "${event || "none"}"`)
  const userId = String(d.userID ?? "").trim()
  if (!userId) return refuse(400, "Missing data.userID")

  const clicked = await clickedOffer(userId)
  if (!clicked) return settle("ignored", "userID is not an OfferZoro click (a Lootably test?). Nothing recorded.")
  if (event === "pending" && !settings.creditPending) return settle("ignored", "Pending at Lootably. It's credited when the approved webhook arrives.")

  const reversal = event === "rejected"
  const offerId = d.offerID ? String(d.offerID) : null
  if (!reversal && clicked.source === LOOTABLY && clicked.externalId && offerId && clicked.externalId !== offerId) {
    return settle("blocked", `Offer mismatch: the user clicked Lootably offer ${clicked.externalId} but converted on ${offerId}. Not paid.`)
  }
  if (!reversal && clicked.source && clicked.source !== LOOTABLY) {
    return settle("blocked", `Offer mismatch: the click was on a ${clicked.source} offer, not a Lootably one. Not paid.`)
  }

  const out = new URLSearchParams()
  out.set("click_id", userId)
  if (offerId) out.set("offer_id", offerId)
  const rev = Number(d.revenue)
  if (Number.isFinite(rev) && rev > 0) out.set("payout", String(rev))
  if (d.goalID) {
    out.set("event_id", String(d.goalID))
    if (clicked.events > 1) out.set("is_multi", "1")
  }
  if (d.goalDescription) out.set("event_name", String(d.goalDescription))
  if (d.offerName) out.set("offer_name", String(d.offerName))
  if (d.transactionID) out.set("txid", String(d.transactionID))
  if (reversal) out.set("status", "reversed")
  if (d.ip) out.set("lootably_user_ip", String(d.ip))
  if (d.countryCode) out.set("lootably_country", String(d.countryCode))
  if (d.currencyReward !== undefined) out.set("lootably_currency_reward", String(d.currencyReward))
  out.set("lootably_event", event)
  out.set("network", LOOTABLY)

  const r = await processPostback(out, ctx)
  const handled = r.httpStatus === 200
  const message = String((r.body as Record<string, unknown>).message ?? (handled ? "OK" : "Not recorded"))
  // A rejection for a conversion we never recorded is fine: acknowledge it.
  if (!handled && reversal) return settle("ignored", `Rejected by Lootably; nothing to undo here (${message}).`)
  return { status: handled ? 200 : r.httpStatus, body: handled ? "OK" : message, outcome: r.outcome, message: `Webhook ${event}: ${message}`, match: r.plan ? `${r.plan.match}${r.plan.matchedBy ? ` by ${r.plan.matchedBy}` : ""}` : null }
}
