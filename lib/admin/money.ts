import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

// One set of money and traffic numbers for every admin screen.
//
//   Revenue            what AdBreak (the network) pays for APPROVED conversions
//   Publisher earnings what those approved conversions pay publishers (after your margin)
//   Margin             revenue - publisher earnings
//   Pending            not approved yet (not counted above)
//   Reversed           the network took it back ("chargeback"), never counted
//   Paid out           payouts you completed
//   Owed               what publishers can withdraw right now (their balances)
//
// Clicks count tracking-link clicks AND offerwall clicks.
// Rows made by the publisher "Test postback" button are ignored everywhere.

const REAL = sql.raw(`coalesce(c."externalOfferId", '') <> 'publisher-postback-test'`)
// Older rows may have no revenue recorded: fall back to the payout.
const REV = sql.raw(`coalesce(c."revenue", c."payout", 0)::numeric`)
const PAY = sql.raw(`coalesce(c."payout", 0)::numeric`)

export interface Range {
  /** Inclusive start. */
  from: Date
  /** Exclusive end. */
  to: Date
}

export interface MoneyTotals {
  clicks: number
  approved: { conversions: number; revenue: number; earnings: number; margin: number }
  pending: { conversions: number; revenue: number; earnings: number }
  reversed: { conversions: number; revenue: number; earnings: number }
  rejected: { conversions: number }
  paidOut: { count: number; amount: number }
}

export interface MoneySnapshot {
  /** Sum of positive publisher balances: what they could withdraw now. */
  owed: number
  /** Publishers whose balance is below zero after reversals. */
  negative: { publishers: number; amount: number }
  openRequests: { count: number; amount: number }
}

export interface DayRow {
  day: string // YYYY-MM-DD (UTC)
  clicks: number
  conversions: number
  revenue: number
  earnings: number
  margin: number
  pendingRevenue: number
}

export type BreakdownBy = "offer" | "publisher" | "country"

export interface BreakdownRow {
  key: string
  label: string
  sub: string | null
  image: string | null
  clicks: number
  conversions: number
  revenue: number
  earnings: number
  margin: number
  pending: number
  reversed: number
  /** Conversions per click, 0-1 (null when there were no clicks). */
  cr: number | null
  /** Revenue per click (null when there were no clicks). */
  epc: number | null
}

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const rows = <T>(r: unknown) => ((r as { rows?: T[] }).rows ?? []) as T[]
const round = (v: number) => Math.round(v * 10000) / 10000

export async function moneyTotals({ from, to }: Range): Promise<MoneyTotals> {
  const [conv, clicks, paid] = await Promise.all([
    db.execute(sql`
      select
        count(*) filter (where c.status = 'approved')::int as approved_n,
        coalesce(sum(${REV}) filter (where c.status = 'approved'), 0) as approved_rev,
        coalesce(sum(${PAY}) filter (where c.status = 'approved'), 0) as approved_pay,
        count(*) filter (where c.status = 'pending')::int as pending_n,
        coalesce(sum(${REV}) filter (where c.status = 'pending'), 0) as pending_rev,
        coalesce(sum(${PAY}) filter (where c.status = 'pending'), 0) as pending_pay,
        count(*) filter (where c.status = 'chargeback')::int as reversed_n,
        coalesce(sum(${REV}) filter (where c.status = 'chargeback'), 0) as reversed_rev,
        coalesce(sum(${PAY}) filter (where c.status = 'chargeback'), 0) as reversed_pay,
        count(*) filter (where c.status = 'rejected')::int as rejected_n
      from conversion c
      where c."createdAt" >= ${from} and c."createdAt" < ${to} and ${REAL}
    `),
    db.execute(sql`
      select
        (select count(*) from click k where k."createdAt" >= ${from} and k."createdAt" < ${to})::int +
        (select count(*) from offerwall_click w where w."createdAt" >= ${from} and w."createdAt" < ${to})::int as clicks
    `),
    db.execute(sql`
      select count(*)::int as n, coalesce(sum(amount::numeric), 0) as amount
      from payout
      where status = 'completed' and coalesce("processedAt", "updatedAt") >= ${from} and coalesce("processedAt", "updatedAt") < ${to}
    `),
  ])
  const c = rows<Record<string, unknown>>(conv)[0] ?? {}
  const revenue = n(c.approved_rev)
  const earnings = n(c.approved_pay)
  const p = rows<Record<string, unknown>>(paid)[0] ?? {}
  return {
    clicks: n(rows<{ clicks: number }>(clicks)[0]?.clicks),
    approved: { conversions: n(c.approved_n), revenue: round(revenue), earnings: round(earnings), margin: round(revenue - earnings) },
    pending: { conversions: n(c.pending_n), revenue: round(n(c.pending_rev)), earnings: round(n(c.pending_pay)) },
    reversed: { conversions: n(c.reversed_n), revenue: round(n(c.reversed_rev)), earnings: round(n(c.reversed_pay)) },
    rejected: { conversions: n(c.rejected_n) },
    paidOut: { count: n(p.n), amount: round(n(p.amount)) },
  }
}

export async function moneySnapshot(): Promise<MoneySnapshot> {
  const [bal, open] = await Promise.all([
    db.execute(sql`
      select
        coalesce(sum(greatest(balance::numeric, 0)), 0) as owed,
        count(*) filter (where balance::numeric < 0)::int as neg_n,
        coalesce(sum(least(balance::numeric, 0)), 0) as neg_amount
      from affiliate
    `),
    db.execute(sql`
      select count(*)::int as n, coalesce(sum(amount::numeric), 0) as amount
      from payout where status in ('pending', 'approved', 'processing')
    `),
  ])
  const b = rows<Record<string, unknown>>(bal)[0] ?? {}
  const o = rows<Record<string, unknown>>(open)[0] ?? {}
  return {
    owed: round(n(b.owed)),
    negative: { publishers: n(b.neg_n), amount: round(Math.abs(n(b.neg_amount))) },
    openRequests: { count: n(o.n), amount: round(n(o.amount)) },
  }
}

/** One row per UTC day in the range, zero-filled. */
export async function moneyDaily({ from, to }: Range): Promise<DayRow[]> {
  const [conv, clicks] = await Promise.all([
    db.execute(sql`
      select to_char(date_trunc('day', c."createdAt"), 'YYYY-MM-DD') as day,
        count(*) filter (where c.status = 'approved')::int as conversions,
        coalesce(sum(${REV}) filter (where c.status = 'approved'), 0) as revenue,
        coalesce(sum(${PAY}) filter (where c.status = 'approved'), 0) as earnings,
        coalesce(sum(${REV}) filter (where c.status = 'pending'), 0) as pending_revenue
      from conversion c
      where c."createdAt" >= ${from} and c."createdAt" < ${to} and ${REAL}
      group by 1
    `),
    db.execute(sql`
      select day, sum(n)::int as clicks from (
        select to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') as day, count(*) as n
        from click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
        union all
        select to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') as day, count(*) as n
        from offerwall_click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
      ) t group by day
    `),
  ])
  const byDay = new Map(rows<Record<string, unknown>>(conv).map((r) => [String(r.day), r]))
  const clickDay = new Map(rows<{ day: string; clicks: number }>(clicks).map((r) => [String(r.day), n(r.clicks)]))
  const out: DayRow[] = []
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()))
  for (let d = start; d < to; d = new Date(d.getTime() + 86400000)) {
    const key = d.toISOString().slice(0, 10)
    const r = byDay.get(key)
    const revenue = n(r?.revenue)
    const earnings = n(r?.earnings)
    out.push({
      day: key,
      clicks: clickDay.get(key) ?? 0,
      conversions: n(r?.conversions),
      revenue: round(revenue),
      earnings: round(earnings),
      margin: round(revenue - earnings),
      pendingRevenue: round(n(r?.pending_revenue)),
    })
  }
  return out
}

/** Approved money and traffic split by offer, publisher or country. */
export async function moneyBreakdown({ from, to }: Range, by: BreakdownBy, limit = 100): Promise<BreakdownRow[]> {
  const convKey =
    by === "offer" ? sql.raw(`c."offerId"::text`) : by === "publisher" ? sql.raw(`c."affiliateId"::text`) : sql.raw(`coalesce(upper(c.country), '??')`)

  const clickSql =
    by === "offer"
      ? sql`
        select key, sum(n)::int as clicks from (
          select "offerId"::text as key, count(*) as n from click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
          union all
          select "offerId"::text as key, count(*) as n from offerwall_click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
        ) t group by key`
      : by === "publisher"
        ? sql`
        select key, sum(n)::int as clicks from (
          select "affiliateId"::text as key, count(*) as n from click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
          union all
          select w."affiliateId"::text as key, count(*) as n from offerwall_click k join offerwall w on w.id = k."offerwallId"
          where k."createdAt" >= ${from} and k."createdAt" < ${to} group by 1
        ) t group by key`
        : sql`
        select key, sum(n)::int as clicks from (
          select coalesce(upper(country), '??') as key, count(*) as n from click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
          union all
          select coalesce(upper(country), '??') as key, count(*) as n from offerwall_click where "createdAt" >= ${from} and "createdAt" < ${to} group by 1
        ) t group by key`

  const [conv, clicks] = await Promise.all([
    db.execute(sql`
      select ${convKey} as key,
        count(*) filter (where c.status = 'approved')::int as conversions,
        coalesce(sum(${REV}) filter (where c.status = 'approved'), 0) as revenue,
        coalesce(sum(${PAY}) filter (where c.status = 'approved'), 0) as earnings,
        coalesce(sum(${PAY}) filter (where c.status = 'pending'), 0) as pending,
        count(*) filter (where c.status = 'chargeback')::int as reversed,
        max(c."offerName") as offer_name
      from conversion c
      where c."createdAt" >= ${from} and c."createdAt" < ${to} and ${REAL}
      group by 1
    `),
    db.execute(clickSql),
  ])

  const clickMap = new Map(rows<{ key: string; clicks: number }>(clicks).map((r) => [String(r.key), n(r.clicks)]))
  const convRows = rows<Record<string, unknown>>(conv)
  const keys = new Set<string>([...convRows.map((r) => String(r.key)), ...clickMap.keys()])
  keys.delete("null")

  // Names for the keys.
  const ids = [...keys].filter((k) => /^\d+$/.test(k)).map(Number)
  const names = new Map<string, { label: string; sub: string | null; image: string | null }>()
  if (by === "offer" && ids.length) {
    const r = await db.execute(sql`select id::text as key, name, category, image from offer where id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`)
    for (const o of rows<Record<string, unknown>>(r)) names.set(String(o.key), { label: String(o.name), sub: o.category ? String(o.category) : null, image: (o.image as string) ?? null })
  }
  if (by === "publisher" && ids.length) {
    const r = await db.execute(sql`select id::text as key, name, email from affiliate where id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`)
    for (const a of rows<Record<string, unknown>>(r)) names.set(String(a.key), { label: String(a.name), sub: a.email ? String(a.email) : null, image: null })
  }
  const region = by === "country" ? new Intl.DisplayNames(["en"], { type: "region" }) : null
  const convMap = new Map(convRows.map((r) => [String(r.key), r]))

  const out: BreakdownRow[] = []
  for (const key of keys) {
    const r = convMap.get(key)
    const clicksN = clickMap.get(key) ?? 0
    const conversions = n(r?.conversions)
    const revenue = n(r?.revenue)
    const earnings = n(r?.earnings)
    let label = names.get(key)?.label
    if (!label) {
      if (by === "country") {
        try {
          label = key === "??" ? "Unknown" : (region?.of(key) ?? key)
        } catch {
          label = key
        }
      } else if (by === "offer") label = r?.offer_name ? String(r.offer_name) : `Offer #${key}`
      else label = `Publisher #${key}`
    }
    out.push({
      key,
      label,
      sub: by === "country" ? (key === "??" ? null : key) : (names.get(key)?.sub ?? (by === "offer" ? `#${key}` : null)),
      image: names.get(key)?.image ?? null,
      clicks: clicksN,
      conversions,
      revenue: round(revenue),
      earnings: round(earnings),
      margin: round(revenue - earnings),
      pending: round(n(r?.pending)),
      reversed: n(r?.reversed),
      cr: clicksN > 0 ? conversions / clicksN : null,
      epc: clicksN > 0 ? revenue / clicksN : null,
    })
  }
  out.sort((a, b) => b.revenue - a.revenue || b.conversions - a.conversions || b.clicks - a.clicks)
  return out.slice(0, limit)
}

/** UTC day boundaries for "last N days" (today included). */
export function lastDays(days: number): Range {
  const now = new Date()
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
  return { from: new Date(to.getTime() - days * 86400000), to }
}

/** Parses YYYY-MM-DD dates from a form into a UTC range (end day included). */
export function rangeFromDates(start: string, end: string): Range | null {
  const re = /^\d{4}-\d{2}-\d{2}$/
  if (!re.test(start) || !re.test(end)) return null
  const from = new Date(`${start}T00:00:00.000Z`)
  const to = new Date(new Date(`${end}T00:00:00.000Z`).getTime() + 86400000)
  if (!(from < to) || to.getTime() - from.getTime() > 400 * 86400000) return null
  return { from, to }
}
