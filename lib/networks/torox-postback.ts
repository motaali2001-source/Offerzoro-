import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { hasValidInboundToken } from "@/lib/postback-utils"
import { logRejectedPostback, processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { writePostbackLog } from "@/lib/postback/log"
import { getToroxSettings, toroxSignatureValid, TOROX } from "@/lib/networks/torox"

/**
 * Torox postback → OfferZoro conversion.
 *
 * Torox calls https://offerzoro.com/api/networks/torox/postback?token=…
 * with id, oid, user_id (our click ID), amount, payout (USD), o_name, sig.
 * Both the token and Torox's signature must check out. A negative payout
 * or amount is a chargeback: the conversion is undone. Torox is answered
 * "1" when the call was handled and "0" when it was refused.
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

/**
 * First real value among the keys. Our URL carries macros like id={id}; if
 * Torox appends its own values instead of filling them in, the literal
 * "{id}" comes first and the real value second, so every value is checked.
 */
const get = (sp: URLSearchParams, ...keys: string[]) => {
  for (const k of keys) {
    for (const v of sp.getAll(k)) {
      const t = v.trim()
      if (t !== "" && !/^[\[{].*[\]}]$/.test(t)) return t
    }
  }
  return null
}

async function knownClick(clickId: string): Promise<boolean> {
  const r = (await db.execute(sql`
    select 1 from "click" where "clickId" = ${clickId}
    union all select 1 from "offerwall_click" where "clickId" = ${clickId}
    limit 1
  `)) as { rows?: unknown[] }
  return !!r.rows?.length
}

export async function handleToroxPostback(sp: URLSearchParams, opts: { callerIp: string | null; dryRun?: boolean }): Promise<ToroxResult> {
  const ctx: PostbackContext = { source: "network", networkSlug: TOROX, callerIp: opts.callerIp, dryRun: opts.dryRun }
  const refuse = async (status: number, message: string): Promise<ToroxResult> => {
    if (!opts.dryRun) await logRejectedPostback(sp, ctx, status, message)
    return { status, body: "0", outcome: status === 401 || status === 403 ? "auth-failed" : "invalid", message }
  }

  const settings = await getToroxSettings()
  if (!settings) return refuse(503, "Torox isn't connected in Networks")
  if (!opts.dryRun && !(await hasValidInboundToken(sp))) return refuse(401, "Invalid or missing token")

  const id = get(sp, "id", "conversion_id", "transaction_id")
  const oid = get(sp, "oid", "offer_id")
  const userId = get(sp, "user_id", "userid", "uid")
  const sig = get(sp, "sig", "signature")
  if (!userId || !oid) return refuse(400, "Missing user_id or oid")
  if (!toroxSignatureValid(oid, userId, sig, settings.secretKey)) return refuse(403, "Torox signature does not match (check the App Key in Networks)")

  // Our click ID is always what Torox calls user_id. Anything else is a test
  // from the Torox dashboard (or a stray call): answered OK, logged, not paid.
  if (!(await knownClick(userId))) {
    const message = "Signature OK, but user_id is not an OfferZoro click (a Torox test postback?). Logged, nothing recorded."
    if (!opts.dryRun) {
      await writePostbackLog({
        source: `network:${TOROX}`,
        query: new URLSearchParams([...sp.entries()].filter(([k]) => !["token", "key", "secret"].includes(k.toLowerCase()))).toString(),
        ip: opts.callerIp,
        outcome: "ignored",
        matchedBy: null,
        message,
        conversionId: null,
        affiliateId: null,
        clickId: null,
        httpStatus: 200,
      })
    }
    return { status: 200, body: "1", outcome: "ignored", message }
  }

  const num = (v: string | null) => (v !== null && Number.isFinite(Number(v)) ? Number(v) : null)
  const payout = num(get(sp, "payout", "payout_usd", "revenue"))
  const amount = num(get(sp, "amount"))
  const status = get(sp, "status")
  const reversal = (payout !== null && payout < 0) || (amount !== null && amount < 0) || (!!status && REVERSE.test(status))

  // The canonical names lib/postback/inbound.ts reads, first (first value wins).
  const out = new URLSearchParams()
  out.set("click_id", userId)
  out.set("offer_id", oid)
  if (payout !== null) out.set("payout", String(Math.abs(payout)))
  const oName = get(sp, "o_name", "offer_name")
  if (oName) out.set("offer_name", oName)
  const eventId = get(sp, "event_id", "goal_id")
  const eventName = get(sp, "event_name", "goal_name", "event")
  if (eventId) out.set("event_id", eventId)
  if (eventName) out.set("event_name", eventName)
  if (reversal) out.set("status", "reversed")
  if (id) {
    // A chargeback may come with its own ID: then undo the click's conversion.
    const keep = !reversal || ((await db.execute(sql`select 1 from "conversion" where "transactionId" = ${id} and "clickId" = ${userId} limit 1`)) as { rows?: unknown[] }).rows?.length
    if (keep) out.set("txid", id)
  }
  // The rest, for the log. Torox's amount is in its own currency and its
  // user_id is a click ID, so neither is passed on under those names.
  for (const [k, v] of sp.entries()) {
    const key = k.toLowerCase()
    if (["token", "key", "secret", "amount", "user_id", "userid", "uid", "id", "oid", "payout", "status"].includes(key)) continue
    if (!out.has(key)) out.append(key, v)
  }
  out.set("network", TOROX)
  if (amount !== null) out.set("torox_amount", String(amount))

  const r = await processPostback(out, ctx)
  const handled = r.httpStatus === 200
  const message = String((r.body as Record<string, unknown>).message ?? (handled ? "OK" : "Not recorded"))
  return { status: handled ? 200 : r.httpStatus, body: handled ? "1" : "0", outcome: r.outcome, message, match: r.plan ? `${r.plan.match}${r.plan.matchedBy ? ` by ${r.plan.matchedBy}` : ""}` : null }
}
