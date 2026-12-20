import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { sendBrandedEmail } from "@/lib/email"
import { logAudit, type AuditActor } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { siteUrl } from "@/lib/panel/current"
import { background } from "@/lib/ops/background"
import {
  earlyFeeFor,
  feeFor,
  isRunDay,
  maskDetails,
  METHOD_INFO,
  methodMinimum,
  normalizeMethod,
  normalizeSettings,
  parseDetails,
  todayInTz,
  type MethodKey,
  type PayoutSettings,
} from "@/lib/payouts/config"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const num = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const cents = (v: number) => Math.floor(v * 100 + 1e-6) / 100

const SETTINGS_KEY = "payout_settings"
/** New payout details wait this long before money can go to them. */
export const METHOD_CHANGE_WAIT_HOURS = 24

export async function getPayoutSettings(): Promise<PayoutSettings> {
  try {
    const raw = await readAppSetting(SETTINGS_KEY)
    return normalizeSettings(raw ? JSON.parse(raw) : null)
  } catch {
    return normalizeSettings(null)
  }
}

export async function savePayoutSettings(input: Partial<PayoutSettings>): Promise<PayoutSettings> {
  const s = normalizeSettings(input)
  await writeAppSetting(SETTINGS_KEY, JSON.stringify(s))
  return s
}

// ------------------------------------------------------------- candidates --

export interface RunCandidate {
  affiliateId: number
  userId: string
  name: string
  email: string
  method: MethodKey | null
  methodLabel: string
  destination: string
  balance: number
  /** Earnings from conversions younger than the hold period. */
  maturing: number
  payable: number
  amount: number
  fee: number
  net: number
  minimum: number
  /** The publisher turned automatic payouts off (they withdraw themselves). */
  autoOff: boolean
  eligible: boolean
  reason: string | null
}

/**
 * Who would be paid if payouts ran now, and why the others are skipped.
 * Payable = balance minus earnings still in the hold period.
 */
export async function computeCandidates(s?: PayoutSettings, onlyAffiliateId?: number): Promise<RunCandidate[]> {
  await ensureOpsSchema()
  const settings = s ?? (await getPayoutSettings())
  const res = await db.execute(sql`
    select a."id", a."userId", a."name", a."email", a."status", a."balance", a."payoutMethod", a."payoutDetails",
      coalesce(pm."payout_hold", false) as hold, pm."hold_reason", pm."method_changed_at",
      coalesce(pm."auto_payout", true) as auto_payout, pm."payout_minimum",
      coalesce((
        select sum(c."payout"::numeric) from "conversion" c
        where c."affiliateId" = a."id" and c."status" = 'approved'
          and c."createdAt" > now() - make_interval(days => ${settings.holdDays})
          and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      ), 0) as maturing,
      exists (select 1 from "payout" p where p."affiliateId" = a."id" and p."status" in ('pending', 'approved', 'processing')) as has_open
    from "affiliate" a
    left join "publisher_meta" pm on pm."affiliate_id" = a."id"
    where a."balance"::numeric > 0 ${onlyAffiliateId ? sql`and a."id" = ${onlyAffiliateId}` : sql``}
    order by a."balance"::numeric desc
  `)
  const now = Date.now()
  return rows(res).map((r) => {
    const method = normalizeMethod(r.payoutMethod as string | null)
    const details = method ? parseDetails(method, r.payoutDetails as string | null) : {}
    const balance = num(r.balance)
    const maturing = Math.min(balance, num(r.maturing))
    const payable = Math.max(0, balance - maturing)
    const amount = cents(payable)
    // A publisher can ask to be paid only from a higher amount than the platform minimum.
    const minimum = Math.max(method ? methodMinimum(settings, method) : settings.minimum, num(r.payout_minimum))
    const autoOff = r.auto_payout === false
    const fee = method ? Math.min(amount, feeFor(settings, method, amount)) : 0
    const changedAt = r.method_changed_at ? new Date(String(r.method_changed_at)).getTime() : 0
    let reason: string | null = null
    if (r.status !== "active") reason = "Account isn't active"
    else if (r.hold) reason = `Payouts on hold${r.hold_reason ? `: ${r.hold_reason}` : ""}`
    else if (!method || !Object.values(details).some(Boolean)) reason = "No payout method set"
    else if (!settings.methods[method].enabled) reason = `${METHOD_INFO[method].label} is turned off`
    else if (changedAt && now - changedAt < METHOD_CHANGE_WAIT_HOURS * 3600000) reason = "Payout details changed in the last 24 hours"
    else if (r.has_open) reason = "Last payout isn't paid yet"
    else if (autoOff) reason = "Turned automatic payouts off (withdraws when they want)"
    else if (amount < minimum) reason = `Below the $${minimum} minimum`
    return {
      affiliateId: Number(r.id),
      userId: String(r.userId),
      name: String(r.name || r.email),
      email: String(r.email),
      method,
      methodLabel: method ? METHOD_INFO[method].label : "None",
      destination: method ? maskDetails(method, details) : "—",
      balance,
      maturing,
      payable,
      amount,
      fee,
      net: Math.max(0, amount - fee),
      minimum,
      autoOff,
      eligible: reason === null,
      reason,
    }
  })
}

// -------------------------------------------------------------------- run --

export interface RunResult {
  runId: number
  date: string
  count: number
  total: number
  skipped: number
}

/**
 * Creates a payout for everyone eligible and takes it off their balance.
 * Scheduled runs happen once per day (a unique index guards double runs).
 */
export async function executeRun(kind: "scheduled" | "manual", actor: AuditActor | null): Promise<RunResult> {
  await ensureOpsSchema()
  const settings = await getPayoutSettings()
  const date = todayInTz()
  const candidates = await computeCandidates(settings)
  const eligible = candidates.filter((c) => c.eligible)

  return db.transaction(async (tx) => {
    const runRes = await tx.execute(sql`
      insert into "payout_run" ("run_date", "kind", "created_by", "created_by_name")
      values (${date}, ${kind}, ${actor?.userId ?? null}, ${actor?.name ?? "Schedule"})
      on conflict do nothing
      returning "id"
    `)
    const runId = Number(rows(runRes)[0]?.id ?? 0)
    if (!runId) throw new Error("Payouts already ran today.")

    let count = 0
    let total = 0
    for (const c of eligible) {
      // Take the money off the balance only if it is still there.
      const took = await tx.execute(sql`
        update "affiliate" set "balance" = "balance" - ${c.amount}, "updatedAt" = now()
        where "id" = ${c.affiliateId} and "balance"::numeric >= ${c.amount}
        returning "payoutDetails"
      `)
      if (!rows(took).length) continue
      const details = parseDetails(c.method!, rows(took)[0].payoutDetails as string | null)
      await tx.execute(sql`
        insert into "payout" ("userId", "affiliateId", "amount", "currency", "method", "status", "payoutDetails", "notes", "fee", "run_id", "kind", "createdAt", "updatedAt")
        values (${c.userId}, ${c.affiliateId}, ${c.amount}, 'USD', ${c.method}, 'pending', ${JSON.stringify(details)}::jsonb,
                ${`${kind === "scheduled" ? "Scheduled" : "Manual"} payout ${date}`}, ${c.fee}, ${runId}, ${kind}, now(), now())
      `)
      count++
      total += c.amount
    }
    const skipped = candidates.length - count
    await tx.execute(sql`
      update "payout_run" set "count" = ${count}, "total" = ${Math.round(total * 100) / 100},
        "skipped" = ${JSON.stringify(candidates.filter((c) => !c.eligible).slice(0, 200).map((c) => ({ id: c.affiliateId, name: c.name, reason: c.reason, payable: c.amount })))}::jsonb
      where "id" = ${runId}
    `)
    await logAudit(actor, "payout.run", `${kind === "scheduled" ? "Scheduled" : "Manual"} payout run: ${count} payout${count === 1 ? "" : "s"}, $${total.toFixed(2)}`, { type: "run", id: runId })
    return { runId, date, count, total: Math.round(total * 100) / 100, skipped }
  })
}

/** Daily cron: runs payouts when today (India time) is a payout day. */
export async function runScheduledIfDue(): Promise<{ ran: boolean; reason?: string; result?: RunResult }> {
  const settings = await getPayoutSettings()
  const today = todayInTz()
  if (!settings.autoCreate) return { ran: false, reason: "Automatic payouts are off" }
  if (!isRunDay(settings, today)) return { ran: false, reason: `Not a payout day (${today})` }
  await ensureOpsSchema()
  const done = await db.execute(sql`select 1 from "payout_run" where "run_date" = ${today} and "kind" = 'scheduled' limit 1`)
  if (rows(done).length) return { ran: false, reason: "Already ran today" }
  try {
    const result = await executeRun("scheduled", null)
    return { ran: true, result }
  } catch (error) {
    return { ran: false, reason: error instanceof Error ? error.message : "Run failed" }
  }
}

// ------------------------------------------------------------ withdraw now --

export interface WithdrawQuote {
  amount: number
  methodFee: number
  earlyFee: number
  net: number
}

/** What an early withdrawal of `amount` costs with this method. */
export function quoteWithdrawal(settings: PayoutSettings, method: MethodKey, amount: number): WithdrawQuote {
  const a = cents(amount)
  const methodFee = Math.min(a, feeFor(settings, method, a))
  const earlyFee = Math.min(a - methodFee, earlyFeeFor(settings, a))
  return { amount: a, methodFee, earlyFee, net: Math.max(0, Math.round((a - methodFee - earlyFee) * 100) / 100) }
}

/**
 * "Withdraw now": the publisher takes unlocked money before the payout day.
 * Same checks as a scheduled payout (active account, no hold, confirmed
 * method past its 24-hour wait, nothing still being paid), then the amount
 * leaves the balance and waits in the admin's payout list like any other.
 */
export async function requestWithdrawal(
  affiliateId: number,
  amountInput: number,
  actor: AuditActor,
): Promise<{ ok: true; payoutId: number; quote: WithdrawQuote } | { error: string }> {
  await ensureOpsSchema()
  const settings = await getPayoutSettings()
  if (!settings.early.enabled) return { error: "Withdrawing early isn't available right now. Your money goes out on the next payout day." }
  const c = (await computeCandidates(settings, affiliateId))[0]
  if (!c) return { error: "There's nothing in your balance to withdraw yet." }
  const amount = cents(Number(amountInput))
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter an amount to withdraw." }
  // Everything that stops a payout stops an early one, except the publisher's own automatic-payout settings.
  const blocking = c.reason && !c.reason.startsWith("Below the") && !c.reason.startsWith("Turned automatic payouts off") ? c.reason : null
  if (blocking) return { error: blocking.endsWith(".") ? blocking : `${blocking}.` }
  if (!c.method) return { error: "Add a payout method first." }
  const minimum = Math.max(settings.early.minimum, methodMinimum(settings, c.method))
  if (amount > c.amount) return { error: `You can withdraw up to $${c.amount.toFixed(2)} now. The rest is still in the ${settings.holdDays}-day hold.` }
  if (amount < minimum) return { error: `The smallest withdrawal by ${METHOD_INFO[c.method].label} is $${minimum.toFixed(2)}.` }
  const quote = quoteWithdrawal(settings, c.method, amount)

  const out = await db.transaction(async (tx) => {
    const open = await tx.execute(sql`select 1 from "payout" where "affiliateId" = ${affiliateId} and "status" in ('pending', 'approved', 'processing') limit 1`)
    if (rows(open).length) return null
    const took = await tx.execute(sql`
      update "affiliate" set "balance" = "balance" - ${amount}, "updatedAt" = now()
      where "id" = ${affiliateId} and "balance"::numeric >= ${amount}
      returning "payoutDetails"
    `)
    if (!rows(took).length) return null
    const details = parseDetails(c.method!, rows(took)[0].payoutDetails as string | null)
    const ins = await tx.execute(sql`
      insert into "payout" ("userId", "affiliateId", "amount", "currency", "method", "status", "payoutDetails", "notes", "fee", "early_fee", "kind", "createdAt", "updatedAt")
      values (${c.userId}, ${affiliateId}, ${amount}, 'USD', ${c.method}, 'pending', ${JSON.stringify(details)}::jsonb,
              ${`Withdraw now ${todayInTz()}: early fee $${quote.earlyFee.toFixed(2)}`}, ${Math.round((quote.methodFee + quote.earlyFee) * 100) / 100}, ${quote.earlyFee}, 'withdrawal', now(), now())
      returning "id"
    `)
    return Number(rows(ins)[0]?.id ?? 0)
  })
  if (!out) return { error: "Your last payout is still being sent. You can withdraw again once it's paid." }
  await logAudit(actor, "payout.withdrawal", `${c.name} asked to withdraw $${amount.toFixed(2)} now (early fee $${quote.earlyFee.toFixed(2)})`, { type: "publisher", id: affiliateId })
  return { ok: true, payoutId: out, quote }
}

// ------------------------------------------------------------ pay / reject --

export async function notifyAllowed(affiliateId: number, key: string): Promise<boolean> {
  const r = rows(await db.execute(sql`select "notify" from "publisher_meta" where "affiliate_id" = ${affiliateId}`))[0]
  const prefs = (r?.notify ?? {}) as Record<string, unknown>
  return prefs[key] !== false
}

export async function markPaid(ids: number[], reference: string, actor: AuditActor): Promise<{ count: number; total: number }> {
  await ensureOpsSchema()
  const ref = reference.trim().slice(0, 200)
  if (!ids.length) return { count: 0, total: 0 }
  const res = await db.execute(sql`
    update "payout" p set "status" = 'completed', "processedAt" = now(), "updatedAt" = now(),
      "reference" = ${ref || null}, "transactionId" = coalesce(${ref || null}, p."transactionId"), "paid_by" = ${actor.userId}
    from "affiliate" a
    where p."id" in ${sql.raw(`(${ids.map((i) => Number(i)).filter(Number.isInteger).join(",") || "0"})`)}
      and p."status" in ('pending', 'approved', 'processing') and a."id" = p."affiliateId"
    returning p."id", p."amount", p."fee", p."method", p."payoutDetails", p."affiliateId", a."name", a."email"
  `)
  const paid = rows(res)
  // Open invoices covered by these payouts are paid now.
  let settled = new Map<number, string[]>()
  try {
    const { settleInvoicesForPayouts } = await import("@/lib/invoices/core")
    settled = await settleInvoicesForPayouts(paid.map((p) => Number(p.id)), ref || null)
  } catch (error) {
    console.error("[payouts] could not settle invoices", error)
  }
  let total = 0
  for (const p of paid) {
    total += num(p.amount)
    const method = normalizeMethod(p.method as string)
    const net = Math.max(0, num(p.amount) - num(p.fee))
    const raw = typeof p.payoutDetails === "string" ? p.payoutDetails : p.payoutDetails ? JSON.stringify(p.payoutDetails) : null
    const where = method ? `${METHOD_INFO[method].label} (${maskDetails(method, parseDetails(method, raw))})` : String(p.method)
    const invoices = settled.get(Number(p.id)) ?? []
    if (await notifyAllowed(Number(p.affiliateId), "payouts")) {
      background(() =>
        sendBrandedEmail({
          to: String(p.email),
          subject: `Payment sent: $${net.toFixed(2)} from OfferZoro`,
          heading: `We've sent you $${net.toFixed(2)}`,
          paragraphs: [
            `Hi ${p.name}, your payout #${p.id} of $${net.toFixed(2)} was sent to ${where}.${num(p.fee) > 0 ? ` A $${num(p.fee).toFixed(2)} ${method ? METHOD_INFO[method].label : ""} fee was taken from $${num(p.amount).toFixed(2)}.` : ""}`,
            ref ? `Payment reference: ${ref}` : "It usually arrives within 1–3 business days.",
            ...(invoices.length ? [`This payment settles invoice${invoices.length === 1 ? "" : "s"} ${invoices.join(", ")}.`] : []),
          ],
          cta: { label: "View receipt", url: `${siteUrl()}/receipt/payout/${p.id}` },
        }),
      )
    }
    await logAudit(actor, "payout.paid", `Paid $${num(p.amount).toFixed(2)} to ${p.name}${ref ? ` (ref ${ref})` : ""}${invoices.length ? `, settles ${invoices.join(", ")}` : ""}`, { type: "publisher", id: Number(p.affiliateId) })
  }
  return { count: paid.length, total: Math.round(total * 100) / 100 }
}

export async function rejectPayout(id: number, reason: string, actor: AuditActor): Promise<{ ok: true } | { error: string }> {
  await ensureOpsSchema()
  const why = reason.trim().slice(0, 300) || "Rejected by admin"
  const out = await db.transaction(async (tx) => {
    const res = await tx.execute(sql`
      update "payout" set "status" = 'rejected', "reject_reason" = ${why}, "processedAt" = now(), "updatedAt" = now()
      where "id" = ${id} and "status" in ('pending', 'approved', 'processing')
      returning "amount", "affiliateId"
    `)
    const p = rows(res)[0]
    if (!p) return null
    // The money goes back to the publisher's balance.
    await tx.execute(sql`update "affiliate" set "balance" = "balance" + ${num(p.amount)}, "updatedAt" = now() where "id" = ${Number(p.affiliateId)}`)
    const a = rows(await tx.execute(sql`select "name", "email" from "affiliate" where "id" = ${Number(p.affiliateId)}`))[0]
    return { amount: num(p.amount), affiliateId: Number(p.affiliateId), name: String(a?.name ?? ""), email: String(a?.email ?? "") }
  })
  if (!out) return { error: "That payout was already paid or rejected." }
  await logAudit(actor, "payout.rejected", `Rejected a $${out.amount.toFixed(2)} payout to ${out.name}: ${why}`, { type: "publisher", id: out.affiliateId })
  if (out.email && (await notifyAllowed(out.affiliateId, "payouts"))) {
    background(() => sendBrandedEmail({
      to: out.email,
      subject: "Your OfferZoro payout couldn't be sent",
      heading: "We couldn't send your payout",
      paragraphs: [`Hi ${out.name}, your $${out.amount.toFixed(2)} payout wasn't sent. The money is back in your balance.`, `Reason: ${why}`, "Check your payout details, or reply in support chat and we'll help."],
      cta: { label: "Open Payments", url: `${siteUrl()}/publisher/payments` },
    }))
  }
  return { ok: true }
}

export async function setHold(affiliateId: number, hold: boolean, reason: string, actor: AuditActor): Promise<void> {
  await ensureOpsSchema()
  const why = reason.trim().slice(0, 200) || null
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "payout_hold", "hold_reason", "updated_at")
    values (${affiliateId}, ${hold}, ${hold ? why : null}, now())
    on conflict ("affiliate_id") do update set "payout_hold" = excluded."payout_hold", "hold_reason" = excluded."hold_reason", "updated_at" = now()
  `)
  const a = rows(await db.execute(sql`select "name" from "affiliate" where "id" = ${affiliateId}`))[0]
  await logAudit(actor, hold ? "payout.hold" : "payout.release", hold ? `Put ${a?.name ?? "a publisher"}'s payouts on hold${why ? `: ${why}` : ""}` : `Released ${a?.name ?? "a publisher"}'s payout hold`, {
    type: "publisher",
    id: affiliateId,
  })
}

/** For the run preview and the next-run card. */
export function summarize(c: RunCandidate[]) {
  const eligible = c.filter((x) => x.eligible)
  return {
    count: eligible.length,
    total: Math.round(eligible.reduce((t, x) => t + x.amount, 0) * 100) / 100,
    net: Math.round(eligible.reduce((t, x) => t + x.net, 0) * 100) / 100,
  }
}

