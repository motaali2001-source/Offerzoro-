import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { FAST_SECONDS, type RiskInput } from "@/lib/fraud-risk"

/**
 * The traffic numbers behind risk scores (admin Fraud & risk) and traffic
 * quality (publisher), from the publisher's own clicks and conversions in
 * the last `days` days. One publisher, or all of them.
 */

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const num = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}

export interface RiskInputs {
  clickMap: Map<number, Row>
  convMap: Map<number, Row>
  speedMap: Map<number, Row>
  networkCr: number
}

export async function loadRiskInputs(onlyAffiliateId?: number, days = 30): Promise<RiskInputs> {
  const since = new Date(Date.now() - days * 86400000)
  const only = onlyAffiliateId ? sql`and "affiliateId" = ${onlyAffiliateId}` : sql``
  const [clickAgg, convAgg, speedAgg, network] = await Promise.all([
    // The publisher's clicks (tracking links + offerwalls): IP spread and bursts.
    db.execute(sql`
      with clicks as (
        select "affiliateId" as aff, "ipAddress" as ip, "createdAt" as at from click where "createdAt" >= ${since} ${only}
        union all
        select w."affiliateId" as aff, k."ipAddress" as ip, k."createdAt" as at
        from offerwall_click k join offerwall w on w.id = k."offerwallId"
        where k."createdAt" >= ${since} ${onlyAffiliateId ? sql`and w."affiliateId" = ${onlyAffiliateId}` : sql``}
      ), per_ip as (
        select aff, ip, count(*) as n from clicks where ip is not null and ip <> '' group by 1, 2
      ), per_hour as (
        select aff, date_trunc('hour', at) as h, count(*) as n from clicks group by 1, 2
      )
      select c.aff,
        count(*)::int as clicks,
        (select count(*) from per_ip p where p.aff = c.aff)::int as unique_ips,
        coalesce((select max(n) from per_ip p where p.aff = c.aff), 0)::int as top_ip,
        coalesce((select max(n) from per_hour h where h.aff = c.aff), 0)::int as peak_hour
      from clicks c group by c.aff
    `),
    db.execute(sql`
      select "affiliateId" as aff,
        count(*) filter (where status in ('approved', 'pending', 'chargeback'))::int as conversions,
        count(*) filter (where status = 'approved')::int as approved,
        count(*) filter (where status = 'chargeback')::int as reversed,
        count(*) filter (where status = 'rejected')::int as rejected,
        coalesce(sum(payout::numeric) filter (where status = 'approved'), 0) as earnings
      from conversion
      where "createdAt" >= ${since} and coalesce("externalOfferId", '') <> 'publisher-postback-test' ${only}
      group by 1
    `),
    // Seconds from the click to the conversion.
    db.execute(sql`
      with timed as (
        select c."affiliateId" as aff, extract(epoch from (c."createdAt" - coalesce(k."createdAt", w."createdAt"))) as secs
        from conversion c
        left join click k on k."clickId" = c."clickId"
        left join offerwall_click w on w."clickId" = c."clickId"
        where c."createdAt" >= ${since}
          and c.status in ('approved', 'pending', 'chargeback')
          and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
          and coalesce(k."createdAt", w."createdAt") is not null
          ${onlyAffiliateId ? sql`and c."affiliateId" = ${onlyAffiliateId}` : sql``}
      )
      select aff, count(*)::int as timed,
        count(*) filter (where secs < ${FAST_SECONDS})::int as fast,
        percentile_cont(0.5) within group (order by secs) as median
      from timed where secs >= 0 group by aff
    `),
    db.execute(sql`
      select
        (select count(*) from conversion where "createdAt" >= ${since} and status in ('approved', 'pending', 'chargeback')
           and coalesce("externalOfferId", '') <> 'publisher-postback-test')::float as conversions,
        ((select count(*) from click where "createdAt" >= ${since}) + (select count(*) from offerwall_click where "createdAt" >= ${since}))::float as clicks
    `),
  ])

  const clickMap = new Map(rowsOf(clickAgg).map((r) => [num(r.aff), r]))
  const convMap = new Map(rowsOf(convAgg).map((r) => [num(r.aff), r]))
  const speedMap = new Map(rowsOf(speedAgg).map((r) => [num(r.aff), r]))
  const net = rowsOf(network)[0] ?? {}
  const networkCr = num(net.clicks) > 0 ? num(net.conversions) / num(net.clicks) : 0

  return { clickMap, convMap, speedMap, networkCr }
}

/** One publisher's RiskInput, with their approved earnings in the window. */
export function riskInputFrom(inputs: RiskInputs, affiliateId: number): { input: RiskInput; earnings: number } {
  const k = inputs.clickMap.get(affiliateId)
  const c = inputs.convMap.get(affiliateId)
  const t = inputs.speedMap.get(affiliateId)
  return {
    input: {
      clicks: num(k?.clicks),
      uniqueIps: num(k?.unique_ips),
      topIpClicks: num(k?.top_ip),
      conversions: num(c?.conversions),
      timedConversions: num(t?.timed),
      fastConversions: num(t?.fast),
      medianSeconds: t?.median == null ? null : num(t.median),
      approved: num(c?.approved),
      reversed: num(c?.reversed),
      rejected: num(c?.rejected),
      peakHourClicks: num(k?.peak_hour),
      networkCr: inputs.networkCr,
    },
    earnings: num(c?.earnings),
  }
}
