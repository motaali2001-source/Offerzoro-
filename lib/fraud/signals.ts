import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { baseCte, TZ } from "@/lib/reversals/core"

/**
 * Fraud signals across all traffic (or one publisher) for the last N days:
 *  - click-to-conversion time, in buckets, with how often each bucket gets
 *    reversed (real users rarely finish an offer in seconds);
 *  - IPs that convert again and again, often for several publishers;
 *  - sub IDs whose conversions get reversed a lot;
 *  - countries with the most reversals.
 */

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const r2 = (x: number) => Math.round(x * 100) / 100

export const CTIT_BUCKETS = [
  { key: "lt10s", label: "Under 10s", max: 10 },
  { key: "lt30s", label: "10–30s", max: 30 },
  { key: "lt1m", label: "30s–1m", max: 60 },
  { key: "lt5m", label: "1–5m", max: 300 },
  { key: "lt30m", label: "5–30m", max: 1800 },
  { key: "lt2h", label: "30m–2h", max: 7200 },
  { key: "lt1d", label: "2h–1d", max: 86400 },
  { key: "gt1d", label: "Over 1 day", max: Number.POSITIVE_INFINITY },
] as const

export interface FraudSignals {
  days: number
  from: string
  to: string
  ctit: { key: string; label: string; conversions: number; bad: number; rate: number; amount: number }[]
  fastShare: number
  sharedIps: { ip: string; conversions: number; publishers: number; bad: number; amount: number; lastAt: string; blocked: boolean }[]
  riskySubs: { affiliateId: number; publisher: string; subId: string; conversions: number; bad: number; rate: number; amount: number; blocked: boolean }[]
  countries: { country: string; conversions: number; bad: number; rate: number; lost: number }[]
}

const iso = (d: Date) => d.toISOString().slice(0, 10)

export async function fraudSignals(opts: { days?: number; affiliateId?: number } = {}): Promise<FraudSignals> {
  await ensureOpsSchema()
  const days = Math.min(Math.max(opts.days ?? 30, 1), 180)
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: TZ }))
  const to = iso(now)
  const from = iso(new Date(now.getTime() - (days - 1) * 86400000))
  const cte = baseCte(from, to)
  const only = opts.affiliateId ? sql`and b.affiliate_id = ${opts.affiliateId}` : sql``
  const live = sql`b.status in ('approved', 'pending', 'chargeback', 'rejected')`
  const bucket = sql`case ${sql.join(
    CTIT_BUCKETS.filter((b) => Number.isFinite(b.max)).map((b) => sql`when b.secs < ${b.max} then ${b.key}`),
    sql` `,
  )} else 'gt1d' end`

  const [ctit, ips, subs, countries] = await Promise.all([
    db.execute(sql`with ${cte}
      select ${bucket} as k, count(*)::int as conversions,
        count(*) filter (where b.status in ('chargeback', 'rejected'))::int as bad, coalesce(sum(b.payout), 0) as amount
      from base b where ${live} and b.secs is not null and b.secs >= 0 ${only} group by 1`),
    db.execute(sql`with ${cte}
      select b.ip, count(*)::int as conversions, count(distinct b.affiliate_id)::int as publishers,
        count(*) filter (where b.status in ('chargeback', 'rejected'))::int as bad, coalesce(sum(b.payout), 0) as amount, max(b.created_at) as last_at,
        exists (select 1 from "traffic_block" t where t.kind = 'ip' and t.value = b.ip) as blocked
      from base b where ${live} and b.ip is not null and b.ip <> 'unknown' ${only}
      group by b.ip having count(*) >= 3 order by count(*) desc, amount desc limit 25`),
    db.execute(sql`with ${cte}
      select b.affiliate_id, coalesce(max(a.name), 'Publisher #' || b.affiliate_id) as publisher, b.sub_id, count(*)::int as conversions,
        count(*) filter (where b.status in ('chargeback', 'rejected'))::int as bad, coalesce(sum(b.payout), 0) as amount,
        exists (select 1 from "traffic_block" t where t.kind = 'sub' and t.value = b.sub_id and t.affiliate_id = b.affiliate_id) as blocked
      from base b left join affiliate a on a.id = b.affiliate_id
      where ${live} and b.sub_id is not null ${only}
      group by b.affiliate_id, b.sub_id
      having count(*) >= 3 and count(*) filter (where b.status in ('chargeback', 'rejected')) > 0
      order by count(*) filter (where b.status in ('chargeback', 'rejected')) * 1.0 / count(*) desc, count(*) desc limit 25`),
    db.execute(sql`with ${cte}
      select b.country, count(*)::int as conversions, count(*) filter (where b.status in ('chargeback', 'rejected'))::int as bad,
        coalesce(sum(b.payout) filter (where b.status in ('chargeback', 'rejected')), 0) as lost
      from base b where ${live} ${only} group by b.country
      having count(*) filter (where b.status in ('chargeback', 'rejected')) > 0
      order by lost desc, bad desc limit 12`),
  ])

  const byKey = new Map(rowsOf(ctit).map((r) => [String(r.k), r]))
  const ctitRows = CTIT_BUCKETS.map((b) => {
    const r = byKey.get(b.key)
    const conversions = n(r?.conversions)
    return { key: b.key, label: b.label, conversions, bad: n(r?.bad), rate: conversions ? r2((n(r?.bad) / conversions) * 100) : 0, amount: r2(n(r?.amount)) }
  })
  const timed = ctitRows.reduce((s, b) => s + b.conversions, 0)
  const fast = ctitRows.filter((b) => b.key === "lt10s" || b.key === "lt30s").reduce((s, b) => s + b.conversions, 0)

  return {
    days,
    from,
    to,
    ctit: ctitRows,
    fastShare: timed ? r2((fast / timed) * 100) : 0,
    sharedIps: rowsOf(ips).map((r) => ({
      ip: String(r.ip),
      conversions: n(r.conversions),
      publishers: n(r.publishers),
      bad: n(r.bad),
      amount: r2(n(r.amount)),
      lastAt: new Date(String(r.last_at)).toISOString(),
      blocked: !!r.blocked,
    })),
    riskySubs: rowsOf(subs).map((r) => ({
      affiliateId: n(r.affiliate_id),
      publisher: String(r.publisher),
      subId: String(r.sub_id),
      conversions: n(r.conversions),
      bad: n(r.bad),
      rate: n(r.conversions) ? r2((n(r.bad) / n(r.conversions)) * 100) : 0,
      amount: r2(n(r.amount)),
      blocked: !!r.blocked,
    })),
    countries: rowsOf(countries).map((r) => ({
      country: String(r.country),
      conversions: n(r.conversions),
      bad: n(r.bad),
      rate: n(r.conversions) ? r2((n(r.bad) / n(r.conversions)) * 100) : 0,
      lost: r2(n(r.lost)),
    })),
  }
}
