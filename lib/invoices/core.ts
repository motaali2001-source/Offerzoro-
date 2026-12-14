import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { sendBrandedEmail } from "@/lib/email"
import { logAudit, type AuditActor } from "@/lib/ops/audit"
import { background } from "@/lib/ops/background"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { siteUrl } from "@/lib/panel/current"
import { maskDetails, METHOD_INFO, normalizeMethod, parseDetails } from "@/lib/payouts/config"
import { getPayoutSettings, notifyAllowed } from "@/lib/payouts/store"

// Publisher invoices: a statement of what OfferZoro owes a publisher for a
// period (usually a month), for every offer or for one offer. The lines are
// worked out from approved conversions when the invoice is made and then
// frozen, so later reversals don't change an invoice that was already sent.
//
// An invoice is "issued" until the payout that covers it is marked paid
// (or an admin marks it paid by hand), then "paid". "void" cancels it and
// frees the period so a new one can be made.

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const num = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const r2 = (v: number) => Math.round(v * 100) / 100
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null)
const DAY = /^\d{4}-\d{2}-\d{2}$/
/** A Postgres "date" as YYYY-MM-DD (node-postgres turns it into local midnight). */
export function dayString(v: unknown): string {
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`
  return String(v ?? "").slice(0, 10)
}
const REAL = sql.raw(`coalesce(c."externalOfferId", '') <> 'publisher-postback-test'`)

export type InvoiceStatus = "issued" | "paid" | "void"

export interface InvoiceLine {
  offerId: number
  offer: string
  conversions: number
  amount: number
  /** Part of the amount that came from the publisher's level bonus. */
  bonus: number
}

export interface InvoiceScope {
  start: string
  end: string
  offerId?: number | null
  /** Empty or missing: every publisher with earnings in the period. */
  affiliateIds?: number[] | null
}

export interface InvoiceDraft {
  affiliateId: number
  publisher: string
  email: string
  visibleAffId: string | null
  conversions: number
  earnings: number
  referral: number
  total: number
  reversedCount: number
  reversedAmount: number
  lines: InvoiceLine[]
  /** Set when this period and offer already has an invoice for the publisher. */
  existing: { id: number; number: string; status: string } | null
}

export interface InvoiceRow {
  id: number
  number: string
  affiliateId: number
  publisher: string
  email: string
  visibleAffId: string | null
  periodStart: string
  periodEnd: string
  offerId: number | null
  offerName: string | null
  status: InvoiceStatus
  conversions: number
  earnings: number
  referral: number
  total: number
  reversedCount: number
  reversedAmount: number
  payoutId: number | null
  paidReference: string | null
  paidAt: string | null
  voidReason: string | null
  emailedAt: string | null
  createdAt: string
  createdBy: string | null
}

export interface InvoiceFull extends InvoiceRow {
  lines: InvoiceLine[]
  note: string | null
  billTo: {
    name: string
    company: string | null
    email: string
    address: string[]
    country: string | null
    taxId: string | null
    method: string | null
  }
  userId: string | null
}

/** "2026-11-01".."2026-11-30" → "November 2026"; anything else → "Nov 3 – Nov 18, 2026". */
export function periodLabel(start: string, end: string): string {
  const s = new Date(`${start}T00:00:00Z`)
  const e = new Date(`${end}T00:00:00Z`)
  const lastOfMonth = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 0))
  if (s.getUTCDate() === 1 && e.getTime() === lastOfMonth.getTime()) {
    return s.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
  }
  const f = (d: Date, year: boolean) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" })
  return `${f(s, s.getUTCFullYear() !== e.getUTCFullYear())} – ${f(e, true)}`
}

/** First and last day of a "YYYY-MM" month. */
export function monthRange(month: string): { start: string; end: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null
  const [y, m] = month.split("-").map(Number)
  if (m < 1 || m > 12) return null
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` }
}

function cleanScope(scope: InvoiceScope): { start: string; end: string; offerId: number | null; ids: number[] } {
  if (!DAY.test(scope.start) || !DAY.test(scope.end)) throw new Error("Pick a valid period.")
  if (scope.end < scope.start) throw new Error("The period ends before it starts.")
  const span = (new Date(`${scope.end}T00:00:00Z`).getTime() - new Date(`${scope.start}T00:00:00Z`).getTime()) / 86400000
  if (span > 370) throw new Error("A period can be at most a year.")
  const today = new Date().toISOString().slice(0, 10)
  if (scope.start > today) throw new Error("That period hasn't started yet.")
  const offerId = scope.offerId && Number.isInteger(Number(scope.offerId)) && Number(scope.offerId) > 0 ? Number(scope.offerId) : null
  const ids = (scope.affiliateIds ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 2000)
  return { start: scope.start, end: scope.end, offerId, ids }
}

/** What each publisher would be invoiced for this period (nothing is saved). */
export async function draftInvoices(scope: InvoiceScope): Promise<InvoiceDraft[]> {
  await ensureOpsSchema()
  const s = cleanScope(scope)
  const from = new Date(`${s.start}T00:00:00Z`)
  const to = new Date(new Date(`${s.end}T00:00:00Z`).getTime() + 86400000)
  const offerSql = s.offerId ? sql`and c."offerId" = ${s.offerId}` : sql``
  const affSql = s.ids.length ? sql`and c."affiliateId" = any(${sql.param(s.ids)}::int[])` : sql``
  const refAffSql = s.ids.length ? sql`and e."referrer_id" = any(${sql.param(s.ids)}::int[])` : sql``

  const [lines, reversed, referral] = await Promise.all([
    db.execute(sql`
      select c."affiliateId" as aff, c."offerId" as oid, coalesce(max(o."name"), max(c."offerName"), 'Offer #' || c."offerId") as offer,
        count(*)::int as n, sum(c."payout"::numeric) as amount, coalesce(sum(b."amount"), 0) as bonus
      from "conversion" c
      left join "offer" o on o."id" = c."offerId"
      left join "conversion_bonus" b on b."conversion_id" = c."id"
      where c."status" = 'approved' and c."createdAt" >= ${from} and c."createdAt" < ${to} and ${REAL} ${offerSql} ${affSql}
      group by 1, 2
    `),
    db.execute(sql`
      select c."affiliateId" as aff, count(*)::int as n, coalesce(sum(c."payout"::numeric), 0) as amount
      from "conversion" c
      where c."status" = 'chargeback' and c."createdAt" >= ${from} and c."createdAt" < ${to} and ${REAL} ${offerSql} ${affSql}
      group by 1
    `),
    // Referral shares only belong on an invoice for all offers.
    s.offerId
      ? Promise.resolve(null)
      : db.execute(sql`
          select e."referrer_id" as aff, sum(e."amount") as amount
          from "referral_earning" e
          where e."status" = 'credited' and e."credited_at" >= ${from} and e."credited_at" < ${to} ${refAffSql}
          group by 1
        `),
  ])

  const by = new Map<number, { lines: InvoiceLine[]; reversedCount: number; reversedAmount: number; referral: number }>()
  const get = (id: number) => {
    let v = by.get(id)
    if (!v) by.set(id, (v = { lines: [], reversedCount: 0, reversedAmount: 0, referral: 0 }))
    return v
  }
  for (const r of rows(lines)) {
    get(Number(r.aff)).lines.push({ offerId: Number(r.oid), offer: String(r.offer), conversions: Number(r.n), amount: r2(num(r.amount)), bonus: r2(num(r.bonus)) })
  }
  for (const r of rows(reversed)) {
    const v = get(Number(r.aff))
    v.reversedCount = Number(r.n)
    v.reversedAmount = r2(num(r.amount))
  }
  if (referral) for (const r of rows(referral)) get(Number(r.aff)).referral = r2(num(r.amount))

  const ids = [...by.keys()]
  if (!ids.length) return []
  const [people, existing] = await Promise.all([
    db.execute(sql`select "id", "name", "email", "visibleAffId" from "affiliate" where "id" = any(${sql.param(ids)}::int[])`),
    db.execute(sql`
      select "id", "number", "status", "affiliate_id" from "publisher_invoice"
      where "affiliate_id" = any(${sql.param(ids)}::int[]) and "status" <> 'void'
        and "period_start" = ${s.start}::date and "period_end" = ${s.end}::date and coalesce("offer_id", 0) = ${s.offerId ?? 0}
    `),
  ])
  const who = new Map(rows(people).map((p) => [Number(p.id), p]))
  const had = new Map(rows(existing).map((e) => [Number(e.affiliate_id), { id: Number(e.id), number: String(e.number), status: String(e.status) }]))

  const out: InvoiceDraft[] = []
  for (const [id, v] of by) {
    const p = who.get(id)
    if (!p) continue
    v.lines.sort((a, b) => b.amount - a.amount)
    const earnings = r2(v.lines.reduce((t, l) => t + l.amount, 0))
    const total = r2(earnings + v.referral)
    if (total <= 0) continue
    out.push({
      affiliateId: id,
      publisher: String(p.name || p.email),
      email: String(p.email || ""),
      visibleAffId: (p.visibleAffId as string | null) ?? null,
      conversions: v.lines.reduce((t, l) => t + l.conversions, 0),
      earnings,
      referral: v.referral,
      total,
      reversedCount: v.reversedCount,
      reversedAmount: v.reversedAmount,
      lines: v.lines,
      existing: had.get(id) ?? null,
    })
  }
  return out.sort((a, b) => b.total - a.total)
}

async function billTo(affiliateId: number) {
  const a = rows(
    await db.execute(sql`
      select "name", "company", "email", "addressLine1", "addressLine2", "city", "state", "postalCode", "country", "taxId", "payoutMethod", "payoutDetails"
      from "affiliate" where "id" = ${affiliateId}
    `),
  )[0]
  if (!a) return {}
  const method = normalizeMethod(a.payoutMethod as string | null)
  const details = method ? parseDetails(method, a.payoutDetails as string | null) : {}
  const cityLine = [a.city, a.state, a.postalCode].filter(Boolean).join(", ")
  return {
    name: String(a.name || ""),
    company: (a.company as string | null) || null,
    email: String(a.email || ""),
    address: [a.addressLine1, a.addressLine2, cityLine].filter((x) => x && String(x).trim()).map(String),
    country: (a.country as string | null) || null,
    taxId: (a.taxId as string | null) || null,
    method: method && Object.values(details).some(Boolean) ? `${METHOD_INFO[method].label} · ${maskDetails(method, details)}` : null,
  }
}

export interface GenerateResult {
  created: { id: number; number: string; publisher: string; total: number }[]
  skipped: number
}

/**
 * Makes invoices for the period. Publishers who already have one for the same
 * period and offer are skipped (void the old one first to remake it). Each
 * new invoice is emailed to the publisher and shows in their bell.
 */
export async function generateInvoices(scope: InvoiceScope, note: string, actor: AuditActor, opts: { email?: boolean } = {}): Promise<GenerateResult> {
  const s = cleanScope(scope)
  const drafts = await draftInvoices(scope)
  const offerName = s.offerId
    ? String(rows(await db.execute(sql`select "name" from "offer" where "id" = ${s.offerId}`))[0]?.name ?? `Offer #${s.offerId}`)
    : null
  const cleanNote = note.trim().slice(0, 500) || null
  const created: GenerateResult["created"] = []
  let skipped = 0
  for (const d of drafts) {
    if (d.existing) {
      skipped++
      continue
    }
    const id = Number(rows(await db.execute(sql`select nextval(pg_get_serial_sequence('publisher_invoice', 'id')) as id`))[0].id)
    const number = `OZ-INV-${s.start.slice(0, 7).replace("-", "")}-${String(id).padStart(5, "0")}`
    try {
      await db.execute(sql`
        insert into "publisher_invoice" ("id", "number", "affiliate_id", "period_start", "period_end", "offer_id", "offer_name", "lines",
          "conversions", "earnings", "referral", "total", "reversed_count", "reversed_amount", "note", "bill_to", "created_by_name")
        values (${id}, ${number}, ${d.affiliateId}, ${s.start}::date, ${s.end}::date, ${s.offerId}, ${offerName}, ${JSON.stringify(d.lines)}::jsonb,
          ${d.conversions}, ${d.earnings}, ${d.referral}, ${d.total}, ${d.reversedCount}, ${d.reversedAmount}, ${cleanNote},
          ${JSON.stringify(await billTo(d.affiliateId))}::jsonb, ${actor.name})
      `)
    } catch (error) {
      // Someone made the same invoice a moment ago.
      if (String((error as { code?: string })?.code ?? (error as Error)?.message).includes("23505") || String(error).includes("duplicate")) {
        skipped++
        continue
      }
      throw error
    }
    created.push({ id, number, publisher: d.publisher, total: d.total })
    if (opts.email !== false) background(() => emailInvoice(id))
  }
  if (created.length) {
    const label = periodLabel(s.start, s.end)
    await logAudit(
      actor,
      "invoice.created",
      `Made ${created.length} invoice${created.length === 1 ? "" : "s"} for ${label}${offerName ? ` (${offerName})` : ""}, $${r2(created.reduce((t, c) => t + c.total, 0)).toFixed(2)} in total`,
      created.length === 1 ? { type: "invoice", id: created[0].id } : undefined,
    )
  }
  return { created, skipped }
}

function toRow(r: Record<string, unknown>): InvoiceRow {
  return {
    id: Number(r.id),
    number: String(r.number),
    affiliateId: Number(r.affiliate_id),
    publisher: String(r.name || r.email || `Publisher #${r.affiliate_id}`),
    email: String(r.email || ""),
    visibleAffId: (r.visibleAffId as string | null) ?? null,
    periodStart: dayString(r.period_start),
    periodEnd: dayString(r.period_end),
    offerId: r.offer_id == null ? null : Number(r.offer_id),
    offerName: (r.offer_name as string | null) ?? null,
    status: String(r.status) as InvoiceStatus,
    conversions: Number(r.conversions ?? 0),
    earnings: num(r.earnings),
    referral: num(r.referral),
    total: num(r.total),
    reversedCount: Number(r.reversed_count ?? 0),
    reversedAmount: num(r.reversed_amount),
    payoutId: r.payout_id == null ? null : Number(r.payout_id),
    paidReference: (r.paid_reference as string | null) ?? null,
    paidAt: iso(r.paid_at),
    voidReason: (r.void_reason as string | null) ?? null,
    emailedAt: iso(r.emailed_at),
    createdAt: iso(r.created_at)!,
    createdBy: (r.created_by_name as string | null) ?? null,
  }
}

export interface InvoiceFilters {
  status?: string
  month?: string
  q?: string
  offerId?: number | null
  affiliateId?: number | null
}

export interface InvoiceList {
  rows: InvoiceRow[]
  totals: { count: number; issued: number; issuedCount: number; paid: number; paidCount: number; void: number }
  months: string[]
}

export async function listInvoices(f: InvoiceFilters = {}): Promise<InvoiceList> {
  await ensureOpsSchema()
  const status = f.status && ["issued", "paid", "void"].includes(f.status) ? f.status : null
  const month = f.month && /^\d{4}-\d{2}$/.test(f.month) ? `${f.month}-01` : null
  const q = f.q?.trim() ? `%${f.q.trim()}%` : null
  const qRaw = f.q?.trim() ?? ""
  const offerId = f.offerId && Number.isInteger(f.offerId) ? f.offerId : null
  const affId = f.affiliateId && Number.isInteger(f.affiliateId) ? f.affiliateId : null
  const where = sql`
    (${month}::date is null or date_trunc('month', i."period_start") = ${month}::date)
    and (${q}::text is null or a."name" ilike ${q} or a."email" ilike ${q} or i."number" ilike ${q} or a."visibleAffId" = ${qRaw} or i."offer_name" ilike ${q})
    and (${offerId}::int is null or i."offer_id" = ${offerId})
    and (${affId}::int is null or i."affiliate_id" = ${affId})
  `
  const [list, totals, months] = await Promise.all([
    db.execute(sql`
      select i.*, a."name", a."email", a."visibleAffId"
      from "publisher_invoice" i join "affiliate" a on a."id" = i."affiliate_id"
      where ${where} and (${status}::text is null or i."status" = ${status})
      order by i."created_at" desc, i."id" desc limit 500
    `),
    db.execute(sql`
      select count(*)::int as n,
        coalesce(sum(i."total") filter (where i."status" = 'issued'), 0) as issued, count(*) filter (where i."status" = 'issued')::int as issued_n,
        coalesce(sum(i."total") filter (where i."status" = 'paid'), 0) as paid, count(*) filter (where i."status" = 'paid')::int as paid_n,
        count(*) filter (where i."status" = 'void')::int as void_n
      from "publisher_invoice" i join "affiliate" a on a."id" = i."affiliate_id"
      where ${where}
    `),
    db.execute(sql`select distinct to_char("period_start", 'YYYY-MM') as m from "publisher_invoice" order by 1 desc limit 36`),
  ])
  const t = rows(totals)[0] ?? {}
  return {
    rows: rows(list).map(toRow),
    totals: { count: Number(t.n ?? 0), issued: num(t.issued), issuedCount: Number(t.issued_n ?? 0), paid: num(t.paid), paidCount: Number(t.paid_n ?? 0), void: Number(t.void_n ?? 0) },
    months: rows(months).map((m) => String(m.m)),
  }
}

export async function invoicesForPublisher(affiliateId: number): Promise<InvoiceRow[]> {
  await ensureOpsSchema()
  const res = await db.execute(sql`
    select i.*, a."name", a."email", a."visibleAffId"
    from "publisher_invoice" i join "affiliate" a on a."id" = i."affiliate_id"
    where i."affiliate_id" = ${affiliateId} and i."status" <> 'void'
    order by i."period_start" desc, i."id" desc limit 100
  `)
  return rows(res).map(toRow)
}

export async function getInvoice(id: number): Promise<InvoiceFull | null> {
  await ensureOpsSchema()
  const r = rows(
    await db.execute(sql`
      select i.*, a."name", a."email", a."visibleAffId", a."userId"
      from "publisher_invoice" i join "affiliate" a on a."id" = i."affiliate_id" where i."id" = ${id}
    `),
  )[0]
  if (!r) return null
  const bill = (r.bill_to ?? {}) as Partial<InvoiceFull["billTo"]>
  return {
    ...toRow(r),
    lines: Array.isArray(r.lines) ? (r.lines as InvoiceLine[]) : [],
    note: (r.note as string | null) ?? null,
    billTo: {
      name: bill.name || String(r.name || ""),
      company: bill.company ?? null,
      email: bill.email || String(r.email || ""),
      address: Array.isArray(bill.address) ? bill.address : [],
      country: bill.country ?? null,
      taxId: bill.taxId ?? null,
      method: bill.method ?? null,
    },
    userId: (r.userId as string | null) ?? null,
  }
}

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Emails the publisher a link to the invoice (if they get payout emails). */
export async function emailInvoice(id: number): Promise<boolean> {
  const inv = await getInvoice(id)
  if (!inv || inv.status === "void" || !inv.email) return false
  if (!(await notifyAllowed(inv.affiliateId, "payouts"))) return false
  const period = periodLabel(inv.periodStart, inv.periodEnd)
  const { holdDays } = await getPayoutSettings()
  const res = await sendBrandedEmail({
    to: inv.email,
    subject: `Your OfferZoro invoice for ${period}: ${money(inv.total)}`,
    heading: `Invoice ${inv.number}`,
    paragraphs: [
      `Hi ${inv.billTo.name || inv.publisher}, here's your invoice for ${period}${inv.offerName ? ` (${inv.offerName})` : ""}: ${money(inv.total)} from ${inv.conversions.toLocaleString("en-US")} approved conversion${inv.conversions === 1 ? "" : "s"}.`,
      inv.status === "paid"
        ? "It's already paid. You'll find the receipt on your Payments page."
        : `You don't need to do anything: it's paid with your regular payout once the earnings are ${holdDays} days old. We'll email you when the money is sent.`,
    ],
    quote: inv.note ?? undefined,
    cta: { label: "View invoice", url: `${siteUrl()}/invoice/${inv.id}` },
  })
  if (res.success) await db.execute(sql`update "publisher_invoice" set "emailed_at" = now() where "id" = ${id}`)
  return res.success
}

export async function markInvoicePaid(id: number, reference: string, actor: AuditActor): Promise<{ ok: true } | { error: string }> {
  await ensureOpsSchema()
  const ref = reference.trim().slice(0, 200) || null
  const r = rows(
    await db.execute(sql`
      update "publisher_invoice" set "status" = 'paid', "paid_at" = now(), "paid_reference" = coalesce(${ref}, "paid_reference"), "updated_at" = now()
      where "id" = ${id} and "status" = 'issued' returning "number", "total", "affiliate_id"
    `),
  )[0]
  if (!r) return { error: "Only an open invoice can be marked paid." }
  await logAudit(actor, "invoice.paid", `Marked invoice ${r.number} paid ($${num(r.total).toFixed(2)})${ref ? `, ref ${ref}` : ""}`, { type: "invoice", id })
  return { ok: true }
}

export async function voidInvoice(id: number, reason: string, actor: AuditActor): Promise<{ ok: true } | { error: string }> {
  await ensureOpsSchema()
  const why = reason.trim().slice(0, 300) || "Cancelled by admin"
  const r = rows(
    await db.execute(sql`
      update "publisher_invoice" set "status" = 'void', "void_reason" = ${why}, "updated_at" = now()
      where "id" = ${id} and "status" = 'issued' returning "number"
    `),
  )[0]
  if (!r) return { error: "Only an open invoice can be cancelled. Paid invoices stay on record." }
  await logAudit(actor, "invoice.void", `Cancelled invoice ${r.number}: ${why}`, { type: "invoice", id })
  return { ok: true }
}

/**
 * After payouts are marked paid: every open invoice of those publishers whose
 * whole period was old enough to be in that payout is now paid by it.
 * Returns the invoice numbers settled per payout.
 */
export async function settleInvoicesForPayouts(payoutIds: number[], reference: string | null): Promise<Map<number, string[]>> {
  const out = new Map<number, string[]>()
  if (!payoutIds.length) return out
  await ensureOpsSchema()
  const { holdDays } = await getPayoutSettings()
  const res = await db.execute(sql`
    with p as (
      select "id", "affiliateId", "createdAt" from "payout" where "id" = any(${sql.param(payoutIds)}::int[]) and "status" = 'completed'
    )
    update "publisher_invoice" i set "status" = 'paid', "paid_at" = now(), "payout_id" = p."id",
      "paid_reference" = coalesce(${reference}, i."paid_reference"), "updated_at" = now()
    from p
    where i."affiliate_id" = p."affiliateId" and i."status" = 'issued'
      and i."period_end" <= (p."createdAt" - make_interval(days => ${holdDays}))::date
    returning p."id" as payout_id, i."number"
  `)
  for (const r of rows(res)) {
    const k = Number(r.payout_id)
    out.set(k, [...(out.get(k) ?? []), String(r.number)])
  }
  return out
}
