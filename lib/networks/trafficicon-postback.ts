import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { writePostbackLog } from "@/lib/postback/log"
import { toroxIpAllowed } from "@/lib/networks/torox"
import { getTrafficIconOptions, TRAFFICICON, TRAFFICICON_NAME } from "@/lib/networks/trafficicon"

/**
 * Traffic Icon (Affise) postback → OfferZoro conversion.
 *
 * - Our URL carries the token and Affise macros: click_id={sub1},
 *   offer_id={offerid}, goal={goal}, sum={sum}, currency={currency},
 *   status={status}, txid={transactionid}, ip={ip}, geo={geo}.
 * - status: 1 approved, 2 pending, 3 declined, 5 approved and on hold.
 *   Declined undoes the conversion. Pending is credited only when the
 *   "wait for approval" option is off; otherwise it is logged and the
 *   approval postback credits it.
 * - The converted offer must be the one the user clicked.
 * - Multi-goal offers: each goal is its own conversion.
 * - Affise only needs an HTTP 200 back.
 */

export interface TrafficIconResult {
  status: number
  body: string
  outcome: string
  message: string
  match?: string | null
}

const SECRET_KEYS = ["token", "key", "secret", "api-key", "api_key"]
const DECLINED = /^(3|declined?|rejected?|reversed?|reversal|charge[_ -]?back|cancel+ed|fraud|refund(ed)?|void(ed)?|-1)$/i
const PENDING = /^(2|pending|in[_ -]?progress|waiting)$/i
const APPROVED = /^(1|5|approved?|confirmed?|hold|on[_ -]?hold|success|paid)$/i

function lowerParams(sp: URLSearchParams): Map<string, string[]> {
  const m = new Map<string, string[]>()
  for (const [k, v] of sp.entries()) {
    const key = k.trim().toLowerCase()
    m.set(key, [...(m.get(key) ?? []), v])
  }
  return m
}

/** First real value (unfilled {macros} skipped). */
const getter = (m: Map<string, string[]>) => (...keys: string[]) => {
  for (const k of keys) {
    for (const v of m.get(k) ?? []) {
      const t = v.trim()
      if (t !== "" && !/^[\[{].*[\]}]$/.test(t)) return t
    }
  }
  return null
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

export async function handleTrafficIconPostback(sp: URLSearchParams, opts: { callerIp: string | null; dryRun?: boolean }): Promise<TrafficIconResult> {
  const ctx: PostbackContext = { source: "network", networkSlug: TRAFFICICON, callerIp: opts.callerIp, dryRun: opts.dryRun }
  const refuse = async (status: number, message: string): Promise<TrafficIconResult> => {
    if (!opts.dryRun) await logRejectedPostback(sp, ctx, status, message)
    return { status, body: "0", outcome: status === 401 || status === 403 ? "auth-failed" : "invalid", message }
  }
  /** Received fine but nothing to credit: logged once, answered OK. */
  const settle = async (outcome: "ignored" | "blocked", message: string): Promise<TrafficIconResult> => {
    if (!opts.dryRun) {
      await writePostbackLog({
        source: `network:${TRAFFICICON}`,
        query: redacted(sp),
        ip: opts.callerIp,
        outcome,
        matchedBy: null,
        message,
        conversionId: null,
        affiliateId: null,
        clickId: null,
        httpStatus: 200,
      })
    }
    return { status: 200, body: "1", outcome, message }
  }

  const settings = await getTrafficIconOptions()
  if (!opts.dryRun && settings.ipLock && !toroxIpAllowed(opts.callerIp, settings.ips)) {
    return refuse(403, `Not from ${TRAFFICICON_NAME}'s postback IPs (${settings.ips.split(",").join(", ")}); came from ${opts.callerIp ?? "unknown"}`)
  }
  if (!opts.dryRun && !(await hasValidInboundToken(sp))) return refuse(401, "Invalid or missing token")

  const get = getter(lowerParams(sp))
  const clickId = get("click_id", "clickid", "sub1")
  const offerId = get("offer_id", "offerid")
  if (!clickId) return refuse(400, "Missing click_id ({sub1} was empty: the click didn't come from OfferZoro)")

  const clicked = await clickedOffer(clickId)
  if (!clicked) return settle("ignored", "click_id is not an OfferZoro click (a test from Traffic Icon?). Logged, nothing recorded.")

  const statusRaw = get("status", "conversion_status") ?? "1"
  const declined = DECLINED.test(statusRaw)
  const pending = PENDING.test(statusRaw)
  if (!declined && !pending && !APPROVED.test(statusRaw)) return settle("ignored", `Unknown status "${statusRaw}". Logged, nothing recorded.`)
  if (pending && settings.waitForApproval) {
    return settle("ignored", "Pending at Traffic Icon. It's credited when Traffic Icon approves it (status 1 or 5).")
  }

  // The converted offer must be the clicked one. Affise's 24-character IDs can't be compared.
  const numericOffer = offerId && /^\d+$/.test(offerId) ? offerId : null
  if (!declined && clicked.source === TRAFFICICON && clicked.externalId && numericOffer && clicked.externalId !== numericOffer) {
    return settle("blocked", `Offer mismatch: the user clicked Traffic Icon offer ${clicked.externalId} but the conversion is for offer ${numericOffer}. Not paid.`)
  }
  if (!declined && clicked.source && clicked.source !== TRAFFICICON) {
    return settle("blocked", `Offer mismatch: the click was on a ${clicked.source} offer, not a Traffic Icon one. Not paid.`)
  }

  const out = new URLSearchParams()
  out.set("click_id", clickId)
  if (offerId) out.set("offer_id", offerId)
  const sum = Number(get("sum", "payout", "revenue"))
  const currency = (get("currency") ?? "usd").toLowerCase()
  // Non-USD sums aren't converted: the offer's listed USD payout is used instead.
  if (Number.isFinite(sum) && sum > 0 && currency === "usd") out.set("payout", String(sum))
  const goal = get("goal", "goal_id")
  if (goal) {
    out.set("event_id", goal)
    if (clicked.events > 1) out.set("is_multi", "1")
  }
  const txid = get("txid", "transactionid", "transaction_id", "action_id")
  if (txid) out.set("txid", txid)
  if (declined) out.set("status", "reversed")
  const extras: [string, string | null][] = [
    ["ti_status", statusRaw],
    ["ti_currency", get("currency")],
    ["ti_sum", get("sum")],
    ["ti_user_ip", get("ip")],
    ["ti_geo", get("geo")],
  ]
  for (const [k, v] of extras) if (v !== null) out.set(k, v)
  out.set("network", TRAFFICICON)

  const r = await processPostback(out, ctx)
  const handled = r.httpStatus === 200
  const message = String((r.body as Record<string, unknown>).message ?? (handled ? "OK" : "Not recorded"))
  return {
    status: handled ? 200 : r.httpStatus,
    body: handled ? "1" : "0",
    outcome: r.outcome,
    message: pending ? `${message} (pending at Traffic Icon)` : message,
    match: r.plan ? `${r.plan.match}${r.plan.matchedBy ? ` by ${r.plan.matchedBy}` : ""}` : null,
  }
}
