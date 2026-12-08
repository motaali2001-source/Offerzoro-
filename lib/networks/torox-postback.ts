import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { writePostbackLog } from "@/lib/postback/log"
import { getToroxSettings, toroxIpAllowed, toroxSignatureValid, TOROX } from "@/lib/networks/torox"

/**
 * Torox postback → OfferZoro conversion, following Torox's "Postback
 * Notifications" spec:
 *
 * - Sent from one IP (44.212.211.226). With the IP lock on (the default),
 *   calls from anywhere else are refused.
 * - Either "Custom Parameter" (our URL carries {macros}) or "Minimal
 *   Parameter" (Torox appends its own, sometimes capitalised: OID=, Amount=).
 *   Both are read, names case-insensitive.
 * - Parameters: id (conversion), oid (offer), user_id (our click ID; never
 *   empty or 0), amount (user currency), currency_name, payout (our revenue,
 *   USD), o_name, sig = md5(oid-user_id-App Key), event (multi-event offers),
 *   package_id, ip_address, subid1-3, click_ts, conversion_ts.
 * - oid is checked against the offer the user clicked, as Torox recommends,
 *   so a conversion for another offer isn't paid.
 * - Reversals ("Send Negative Postback in case of Reversals?") arrive with a
 *   negative amount or payout: the conversion is undone.
 * - We answer "1" when the postback was received and handled (duplicates
 *   too, so Torox stops retrying) and "0" when it was received incorrectly;
 *   Torox retries up to 5 times on anything but "1", then emails the
 *   conversion.
 */

export interface ToroxResult {
  status: number
  /** What Torox gets back: "1" or "0". */
  body: "1" | "0"
  outcome: string
  message: string
  match?: string | null
}

const REVERSE = /^(rejected?|reversed?|reversal|charge[_ -]?back|cancel+ed|fraud|refund(ed)?|void(ed)?|-1)$/i
const SECRET_KEYS = ["token", "key", "secret"]

/** Parameters by lower-cased name, every value kept in order. */
function lowerParams(sp: URLSearchParams): Map<string, string[]> {
  const m = new Map<string, string[]>()
  for (const [k, v] of sp.entries()) {
    const key = k.trim().toLowerCase()
    m.set(key, [...(m.get(key) ?? []), v])
  }
  return m
}

/**
 * First real value among the keys (any letter case). Our URL carries macros
 * like id={id}; if Torox appends its own values instead of filling them in,
 * the literal "{id}" comes first and the real value second, so every value
 * is checked and unfilled macros are skipped.
 */
const getter = (m: Map<string, string[]>) => (...keys: string[]) => {
  for (const k of keys) {
    for (const v of m.get(k) ?? []) {
      const t = v.trim()
      if (t !== "" && !/^[\[{].*[\]}]$/.test(t)) return t
    }
  }
  return null
}

/** The clicked offer behind our click ID, from either click table. */
async function clickedOffer(clickId: string): Promise<{ source: string | null; externalId: string | null } | null> {
  const r = (await db.execute(sql`
    select o."externalSource" as source, o."externalId" as external_id from "click" c left join "offer" o on o."id" = c."offerId" where c."clickId" = ${clickId}
    union all
    select o."externalSource", o."externalId" from "offerwall_click" c left join "offer" o on o."id" = c."offerId" where c."clickId" = ${clickId}
    limit 1
  `)) as { rows?: Record<string, unknown>[] }
  const row = r.rows?.[0]
  if (!row) return null
  return { source: (row.source as string | null) ?? null, externalId: row.external_id == null ? null : String(row.external_id) }
}

const redacted = (sp: URLSearchParams) => new URLSearchParams([...sp.entries()].filter(([k]) => !SECRET_KEYS.includes(k.toLowerCase()))).toString()

export async function handleToroxPostback(sp: URLSearchParams, opts: { callerIp: string | null; dryRun?: boolean }): Promise<ToroxResult> {
  const ctx: PostbackContext = { source: "network", networkSlug: TOROX, callerIp: opts.callerIp, dryRun: opts.dryRun }
  const refuse = async (status: number, message: string): Promise<ToroxResult> => {
    if (!opts.dryRun) await logRejectedPostback(sp, ctx, status, message)
    return { status, body: "0", outcome: status === 401 || status === 403 ? "auth-failed" : "invalid", message }
  }
  /** Received fine but not paid: logged once and answered "1" so Torox doesn't retry. */
  const settle = async (outcome: "ignored" | "blocked", message: string): Promise<ToroxResult> => {
    if (!opts.dryRun) {
      await writePostbackLog({
        source: `network:${TOROX}`,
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

  const settings = await getToroxSettings()
  if (!settings) return refuse(503, "Torox isn't connected in Networks")
  if (!opts.dryRun && settings.ipLock && !toroxIpAllowed(opts.callerIp, settings.ips)) {
    return refuse(403, `Not from Torox's postback IP (${settings.ips.split(",").join(", ")}); came from ${opts.callerIp ?? "unknown"}`)
  }
  if (!opts.dryRun && !(await hasValidInboundToken(sp))) return refuse(401, "Invalid or missing token")

  const get = getter(lowerParams(sp))
  const id = get("id", "conversion_id", "transaction_id")
  const oid = get("oid", "offer_id")
  const userId = get("user_id", "userid", "uid")
  const sig = get("sig", "signature")
  if (!userId || userId === "0") return refuse(400, "Missing user_id (Torox must never send it empty or 0)")
  if (!oid) return refuse(400, "Missing oid")
  if (!toroxSignatureValid(oid, userId, sig, settings.secretKey)) return refuse(403, "Torox signature does not match (check the App Key in Networks)")

  // Our click ID is always what Torox calls user_id. Anything else is a test
  // from the Torox Postback Tester (or a stray call): answered OK, logged, not paid.
  const clicked = await clickedOffer(userId)
  if (!clicked) return settle("ignored", "Signature OK, but user_id is not an OfferZoro click (Torox Postback Tester?). Logged, nothing recorded.")

  const num = (v: string | null) => (v !== null && Number.isFinite(Number(v)) ? Number(v) : null)
  const payout = num(get("payout", "payout_usd", "revenue"))
  const amount = num(get("amount"))
  const status = get("status")
  const reversal = (payout !== null && payout < 0) || (amount !== null && amount < 0) || (!!status && REVERSE.test(status))

  // Torox: compare the clicked offer with the converted one to stop fraud.
  if (!reversal && clicked.source === TOROX && clicked.externalId && clicked.externalId !== oid) {
    return settle("blocked", `Offer mismatch: the user clicked Torox offer ${clicked.externalId} but the conversion is for offer ${oid}. Not paid.`)
  }
  if (!reversal && clicked.source && clicked.source !== TOROX) {
    return settle("blocked", `Offer mismatch: the click was on a ${clicked.source} offer, not a Torox one (oid ${oid}). Not paid.`)
  }

  // The canonical names lib/postback/inbound.ts reads, first (first value wins).
  const out = new URLSearchParams()
  out.set("click_id", userId)
  out.set("offer_id", oid)
  if (payout !== null) out.set("payout", String(Math.abs(payout)))
  const oName = get("o_name", "offer_name")
  if (oName) out.set("offer_name", oName)
  const eventId = get("event_id", "goal_id")
  const eventName = get("event", "event_name", "goal_name")
  if (eventId) out.set("event_id", eventId)
  if (eventName) out.set("event_name", eventName)
  if (reversal) out.set("status", "reversed")
  if (id) {
    // A reversal may come with its own ID: then undo the click's conversion.
    const keep = !reversal || ((await db.execute(sql`select 1 from "conversion" where "transactionId" = ${id} and "clickId" = ${userId} limit 1`)) as { rows?: unknown[] }).rows?.length
    if (keep) out.set("txid", id)
  }
  // Torox's extras, kept under clear names for the log and reports.
  const extras: [string, string | null][] = [
    ["torox_amount", amount === null ? null : String(amount)],
    ["torox_currency", get("currency_name")],
    ["torox_package_id", get("package_id")],
    ["torox_user_ip", get("ip_address")],
    ["torox_subid1", get("subid1")],
    ["torox_subid2", get("subid2")],
    ["torox_subid3", get("subid3")],
    ["torox_click_ts", get("click_ts")],
    ["torox_conversion_ts", get("conversion_ts")],
  ]
  for (const [k, v] of extras) if (v !== null) out.set(k, v)
  // Anything else Torox adds later, as-is (minus secrets and what is mapped above).
  const mapped = new Set([...SECRET_KEYS, "amount", "user_id", "userid", "uid", "id", "oid", "payout", "status", "sig", "o_name", "event", "currency_name", "package_id", "ip_address", "subid1", "subid2", "subid3", "click_ts", "conversion_ts"])
  for (const [k, v] of sp.entries()) {
    const key = k.toLowerCase()
    if (mapped.has(key) || /^[\[{].*[\]}]$/.test(v.trim())) continue
    if (!out.has(key)) out.append(key, v)
  }
  out.set("network", TOROX)

  const r = await processPostback(out, ctx)
  const handled = r.httpStatus === 200
  const message = String((r.body as Record<string, unknown>).message ?? (handled ? "OK" : "Not recorded"))
  return { status: handled ? 200 : r.httpStatus, body: handled ? "1" : "0", outcome: r.outcome, message, match: r.plan ? `${r.plan.match}${r.plan.matchedBy ? ` by ${r.plan.matchedBy}` : ""}` : null }
}
