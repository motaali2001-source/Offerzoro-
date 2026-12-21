import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { baseCte, TZ } from "@/lib/reversals/core"

/**
 * Reversal reports: how much was reversed or rejected, grouped by offer,
 * publisher, network, country, sub ID or day, for a date range.
 *
 *   rate = (reversed + rejected) / all conversions
 *   lost = publisher payout of those conversions
 */

export const DIMENSIONS = ["offer", "publisher", "network", "country", "sub", "day"] as const
export type Dimension = (typeof DIMENSIONS)[number]

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const r2 = (x: number) => Math.round(x * 100) / 100

export interface ReportRow {
  key: string
  label: string
  /** Publisher or offer ID behind the row, for links and actions. */
  id: number | null
  conversions: number
  reversed: number
  rejected: number
  rate: number
  lost: number
  revenueLost: number
}

export interface ReversalReport {
  from: string
  to: string
  totals: { chargebackAmount: number; rejectedAmount: number; conversions: number; reversed: number; rejected: number; rate: number; lost: number; revenueLost: number; byAdmin: number; byNetwork: number; byRule: number }
  previous: { rate: number; lost: number }
  trend: { day: string; chargebacks: number; chargebackAmount: number; rejectedAmount: number; conversions: number; bad: number; lost: number }[]
  rows: ReportRow[]
}

const today = () => new Date(new Date().toLocaleString("en-US", { timeZone: TZ }))
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Default range: the last 30 days, India time. */
export function defaultRange(from?: string, to?: string) {
  const t = today()
  const end = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : iso(t)
  const s = new Date(t)
  s.setDate(s.getDate() - 29)
  const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : iso(s)
  return start <= end ? { from: start, to: end } : { from: end, to: start }
}

function previousRange(from: string, to: string) {
  const a = new Date(`${from}T00:00:00Z`)
  const b = new Date(`${to}T00:00:00Z`)
  const days = Math.round((b.getTime() - a.getTime()) / 86400000) + 1
  const pTo = new Date(a.getTime() - 86400000)
  const pFrom = new Date(pTo.getTime() - (days - 1) * 86400000)
  return { from: pFrom.toISOString().slice(0, 10), to: pTo.toISOString().slice(0, 10) }
}

const SPLIT = sql`
  coalesce(sum(b.payout) filter (where b.status = 'chargeback'), 0) as chargeback_amount,
  coalesce(sum(b.payout) filter (where b.status = 'rejected'), 0) as rejected_amount`

const AGG = sql`
  ${SPLIT},
  count(*)::int as conversions,
  count(*) filter (where b.status = 'chargeback')::int as reversed,
  count(*) filter (where b.status = 'rejected')::int as rejected,
  coalesce(sum(b.payout) filter (where b.status in ('chargeback', 'rejected')), 0) as lost,
  coalesce(sum(b.revenue) filter (where b.status = 'chargeback'), 0) as revenue_lost`

export async function reversalReport(dim: Dimension, range: { from?: string; to?: string }, opts: { affiliateId?: number; limit?: number } = {}): Promise<ReversalReport> {
  await ensureOpsSchema()
  const { from, to } = defaultRange(range.from, range.to)
  const prev = previousRange(from, to)
  const only = opts.affiliateId ? sql`and b.affiliate_id = ${opts.affiliateId}` : sql``
  const statuses = sql`b.status in ('approved', 'pending', 'chargeback', 'rejected')`
  const group =
    dim === "offer"
      ? { key: sql`b.offer_id::text`, label: sql`coalesce(max(o.name), 'Offer #' || b.offer_id)`, id: sql`b.offer_id`, join: sql`left join offer o on o.id = b.offer_id`, by: sql`b.offer_id` }
      : dim === "publisher"
        ? { key: sql`b.affiliate_id::text`, label: sql`coalesce(max(a.name), 'Publisher #' || b.affiliate_id)`, id: sql`b.affiliate_id`, join: sql`left join affiliate a on a.id = b.affiliate_id`, by: sql`b.affiliate_id` }
        : dim === "network"
          ? { key: sql`b.network`, label: sql`b.network`, id: sql`null::int`, join: sql``, by: sql`b.network` }
          : dim === "country"
            ? { key: sql`b.country`, label: sql`b.country`, id: sql`null::int`, join: sql``, by: sql`b.country` }
            : dim === "sub"
              ? { key: sql`coalesce(b.sub_id, '')`, label: sql`coalesce(b.sub_id, '(no sub ID)')`, id: sql`null::int`, join: sql``, by: sql`b.sub_id` }
              : { key: sql`b.day::text`, label: sql`b.day::text`, id: sql`null::int`, join: sql``, by: sql`b.day` }

  const [totals, prevTotals, sources, trend, rows] = await Promise.all([
    db.execute(sql`with ${baseCte(from, to)} select ${AGG} from base b where ${statuses} ${only}`),
    db.execute(sql`with ${baseCte(prev.from, prev.to)} select ${AGG} from base b where ${statuses} ${only}`),
    db.execute(sql`with ${baseCte(from, to)}
      select coalesce(nt.source, 'network') as source, count(*)::int as n
      from base b left join "reversal_note" nt on nt.conversion_id = b.id
      where b.status in ('chargeback', 'rejected') ${only} group by 1`),
    db.execute(sql`with ${baseCte(from, to)}
      select b.day::text as day, ${SPLIT}, count(*) filter (where b.status = 'chargeback')::int as chargebacks,
        count(*)::int as conversions, count(*) filter (where b.status in ('chargeback', 'rejected'))::int as bad,
        coalesce(sum(b.payout) filter (where b.status in ('chargeback', 'rejected')), 0) as lost
      from base b where ${statuses} ${only} group by b.day order by b.day`),
    db.execute(sql`with ${baseCte(from, to)}
      select ${group.key} as key, ${group.label} as label, ${group.id} as id, ${AGG}
      from base b ${group.join} where ${statuses} ${only}
      group by ${group.by}
      having count(*) filter (where b.status in ('chargeback', 'rejected')) > 0 or ${dim === "day"}
      order by ${dim === "day" ? sql`${group.by} desc` : sql`lost desc, conversions desc`}
      limit ${opts.limit ?? 100}`),
  ])

  const toRow = (r: Row): ReportRow => {
    const conversions = n(r.conversions)
    const bad = n(r.reversed) + n(r.rejected)
    return {
      key: String(r.key ?? ""),
      label: String(r.label ?? ""),
      id: r.id == null ? null : n(r.id),
      conversions,
      reversed: n(r.reversed),
      rejected: n(r.rejected),
      rate: conversions ? r2((bad / conversions) * 100) : 0,
      lost: r2(n(r.lost)),
      revenueLost: r2(n(r.revenue_lost)),
    }
  }
  const raw = rowsOf(totals)[0] ?? {}
  const t = toRow(raw)
  const split = (row?: Row) => ({
    chargebackAmount: r2(n(row?.chargeback_amount)),
    rejectedAmount: r2(n(row?.rejected_amount)),
  })
  const p = toRow(rowsOf(prevTotals)[0] ?? {})
  const src = new Map(rowsOf(sources).map((r) => [String(r.source), n(r.n)]))

  // Every day in the range, zeros included, so the chart has no gaps.
  const byDay = new Map(rowsOf(trend).map((r) => [String(r.day), r]))
  const days: ReversalReport["trend"] = []
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d = new Date(d.getTime() + 86400000)) {
    const k = d.toISOString().slice(0, 10)
    const r = byDay.get(k)
    days.push({ day: k, ...split(r), chargebacks: n(r?.chargebacks), conversions: n(r?.conversions), bad: n(r?.bad), lost: r2(n(r?.lost)) })
  }

  return {
    from,
    to,
    totals: {
      ...split(raw),
      conversions: t.conversions,
      reversed: t.reversed,
      rejected: t.rejected,
      rate: t.rate,
      lost: t.lost,
      revenueLost: t.revenueLost,
      byAdmin: src.get("admin") ?? 0,
      byNetwork: src.get("network") ?? 0,
      byRule: src.get("rule") ?? 0,
    },
    previous: { rate: p.rate, lost: p.lost },
    trend: days,
    rows: rowsOf(rows).map(toRow),
  }
}

export interface PublisherReversal {
  id: number
  date: string
  offer: string
  status: "chargeback" | "rejected"
  payout: number
  reason: string
  by: "network" | "admin" | "rule"
  subId: string | null
  country: string
}

/** A publisher's own reversed and rejected conversions, with the reason they were given. */
export async function publisherReversals(affiliateId: number, range: { from?: string; to?: string }, limit = 200): Promise<PublisherReversal[]> {
  await ensureOpsSchema()
  const { from, to } = defaultRange(range.from, range.to)
  const res = await db.execute(sql`with ${baseCte(from, to)}
    select b.id, b.created_at, coalesce(o.name, c."offerName", 'Offer #' || b.offer_id) as offer, b.status, b.payout, b.sub_id, b.country,
      nt.reason as note, nt.source,
      (select cb.reason from chargeback cb where cb."conversionId" = b.id order by cb.id desc limit 1) as cb_reason
    from base b
    join conversion c on c.id = b.id
    left join offer o on o.id = b.offer_id
    left join "reversal_note" nt on nt.conversion_id = b.id
    where b.affiliate_id = ${affiliateId} and b.status in ('chargeback', 'rejected')
    order by b.created_at desc limit ${limit}`)
  return rowsOf(res).map((r) => {
    const raw = String(r.note ?? r.cb_reason ?? "").trim()
    // Older reversals only have the chargeback wording: "Reversed by admin: …"
    // (your team) or "Reversed by network (status=…)" (the advertiser).
    const byAdmin = !r.note && /^reversed by admin/i.test(raw)
    const by = r.source === "admin" || byAdmin ? "admin" : r.source === "rule" ? "rule" : "network"
    const fallback = r.status === "chargeback" ? "Reversed by the advertiser" : "Rejected by the advertiser"
    const reason = /^reversed by network/i.test(raw)
      ? fallback
      : raw.replace(/^Reversed by admin:?\s*/i, "") || (by === "admin" ? "Reversed after review" : fallback)
    return {
      id: n(r.id),
      date: new Date(String(r.created_at)).toISOString(),
      offer: String(r.offer),
      status: r.status === "rejected" ? "rejected" : "chargeback",
      payout: n(r.payout),
      reason,
      by,
      subId: (r.sub_id as string | null) ?? null,
      country: String(r.country ?? "??"),
    } satisfies PublisherReversal
  })
}
