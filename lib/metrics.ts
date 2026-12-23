import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'

/**
 * One definition of "a conversion that counts" for every dashboard number:
 * approved or still pending. Rejected ones never paid, and reversed ones
 * ("chargeback": the network took the money back) no longer pay. Rows made
 * by the publisher "Test postback" button never count either (older versions
 * saved a fake approved $1.00 conversion each time it was clicked).
 *
 * Raw-column SQL so it can be used inside filters and joins alike.
 */
export const COUNTED_CONVERSION_SQL = sql.raw(
  `"conversion"."status" in ('approved', 'pending') AND coalesce("conversion"."externalOfferId", '') <> 'publisher-postback-test'`,
)

/** Only excludes the fake test rows (keeps rejected, for status breakdowns). */
export const REAL_CONVERSION_SQL = sql.raw(
  `coalesce("conversion"."externalOfferId", '') <> 'publisher-postback-test'`,
)

export interface PeriodStats {
  today: number
  yesterday: number
  last30Days: number
  /** Yesterday up to the same time of day as now, for a like-for-like comparison. */
  sameTimeYesterday: number
}

export interface DailyPoint {
  day: string // YYYY-MM-DD (UTC)
  clicks: number
  conversions: number
  earnings: number
}

export interface PublisherMetrics {
  totalClicks: number
  totalConversions: number
  totalEarnings: number
  clicks: PeriodStats
  conversions: PeriodStats
  earnings: PeriodStats
  /** Last 10 days, oldest first, for the dashboard sparklines. */
  daily: DailyPoint[]
  /** Earnings in each UTC hour (0 to 23) of today and of yesterday. */
  hourly: { today: number[]; yesterday: number[] }
}

const n = (value: unknown) => {
  const num = typeof value === 'number' ? value : Number.parseFloat(String(value ?? 0))
  return Number.isFinite(num) ? num : 0
}

/**
 * Real, query-backed numbers for one publisher. Clicks include BOTH tracking
 * link clicks and offerwall clicks (offerwall conversions were counted while
 * their clicks were not, which pushed conversion rates over 100%).
 * Days are UTC calendar days, like the rest of the platform.
 */
export async function getPublisherMetrics(affiliateId: number): Promise<PublisherMetrics> {
  // The four reads are independent: run them side by side.
  const [conv, clicks, daily, hours] = await Promise.all([db.execute(sql`
    SELECT
      count(*)::int AS total,
      coalesce(sum(payout), 0)::float AS earnings,
      count(*) FILTER (WHERE "createdAt" >= current_date)::int AS conv_today,
      count(*) FILTER (WHERE "createdAt" >= current_date - 1 AND "createdAt" < current_date)::int AS conv_yesterday,
      count(*) FILTER (WHERE "createdAt" >= current_date - 30)::int AS conv_30,
      count(*) FILTER (WHERE "createdAt" >= current_date - 1 AND "createdAt" < (now() AT TIME ZONE 'UTC') - interval '1 day')::int AS conv_same,
      coalesce(sum(payout) FILTER (WHERE "createdAt" >= current_date), 0)::float AS earn_today,
      coalesce(sum(payout) FILTER (WHERE "createdAt" >= current_date - 1 AND "createdAt" < current_date), 0)::float AS earn_yesterday,
      coalesce(sum(payout) FILTER (WHERE "createdAt" >= current_date - 30), 0)::float AS earn_30,
      coalesce(sum(payout) FILTER (WHERE "createdAt" >= current_date - 1 AND "createdAt" < (now() AT TIME ZONE 'UTC') - interval '1 day'), 0)::float AS earn_same
    FROM conversion
    WHERE "affiliateId" = ${affiliateId} AND ${COUNTED_CONVERSION_SQL}
  `),
  db.execute(sql`
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE created >= current_date)::int AS today,
      count(*) FILTER (WHERE created >= current_date - 1 AND created < current_date)::int AS yesterday,
      count(*) FILTER (WHERE created >= current_date - 30)::int AS last30,
      count(*) FILTER (WHERE created >= current_date - 1 AND created < (now() AT TIME ZONE 'UTC') - interval '1 day')::int AS same
    FROM (
      SELECT "createdAt" AS created FROM click WHERE "affiliateId" = ${affiliateId}
      UNION ALL
      SELECT oc."createdAt" FROM offerwall_click oc
        JOIN offerwall o ON o.id = oc."offerwallId"
        WHERE o."affiliateId" = ${affiliateId}
    ) all_clicks
  `),
  db.execute(sql`
    WITH days AS (
      SELECT generate_series(current_date - 9, current_date, interval '1 day')::date AS day
    ),
    conv AS (
      SELECT "createdAt"::date AS day, count(*)::int AS conversions, coalesce(sum(payout), 0)::float AS earnings
      FROM conversion
      WHERE "affiliateId" = ${affiliateId} AND "createdAt" >= current_date - 9 AND ${COUNTED_CONVERSION_SQL}
      GROUP BY 1
    ),
    clk AS (
      SELECT created::date AS day, count(*)::int AS clicks
      FROM (
        SELECT "createdAt" AS created FROM click
          WHERE "affiliateId" = ${affiliateId} AND "createdAt" >= current_date - 9
        UNION ALL
        SELECT oc."createdAt" FROM offerwall_click oc
          JOIN offerwall o ON o.id = oc."offerwallId"
          WHERE o."affiliateId" = ${affiliateId} AND oc."createdAt" >= current_date - 9
      ) recent
      GROUP BY 1
    )
    SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
      coalesce(clk.clicks, 0) AS clicks,
      coalesce(conv.conversions, 0) AS conversions,
      coalesce(conv.earnings, 0) AS earnings
    FROM days
    LEFT JOIN conv ON conv.day = days.day
    LEFT JOIN clk ON clk.day = days.day
    ORDER BY days.day
  `),
  // Today and yesterday, hour by hour, for the "today against yesterday" chart.
  db.execute(sql`
    SELECT extract(hour from "createdAt")::int AS h,
      coalesce(sum(payout) FILTER (WHERE "createdAt" >= current_date), 0)::float AS today,
      coalesce(sum(payout) FILTER (WHERE "createdAt" < current_date), 0)::float AS yesterday
    FROM conversion
    WHERE "affiliateId" = ${affiliateId} AND "createdAt" >= current_date - 1 AND ${COUNTED_CONVERSION_SQL}
    GROUP BY 1
  `),
  ])

  const c = (conv.rows[0] ?? {}) as Record<string, unknown>
  const hourly = { today: new Array<number>(24).fill(0), yesterday: new Array<number>(24).fill(0) }
  for (const row of hours.rows as Array<Record<string, unknown>>) {
    const h = n(row.h)
    if (h < 0 || h > 23) continue
    hourly.today[h] = Math.round(n(row.today) * 100) / 100
    hourly.yesterday[h] = Math.round(n(row.yesterday) * 100) / 100
  }
  const k = (clicks.rows[0] ?? {}) as Record<string, unknown>

  return {
    totalClicks: n(k.total),
    totalConversions: n(c.total),
    totalEarnings: Math.round(n(c.earnings) * 100) / 100,
    clicks: { today: n(k.today), yesterday: n(k.yesterday), last30Days: n(k.last30), sameTimeYesterday: n(k.same) },
    conversions: { today: n(c.conv_today), yesterday: n(c.conv_yesterday), last30Days: n(c.conv_30), sameTimeYesterday: n(c.conv_same) },
    earnings: {
      today: Math.round(n(c.earn_today) * 100) / 100,
      yesterday: Math.round(n(c.earn_yesterday) * 100) / 100,
      last30Days: Math.round(n(c.earn_30) * 100) / 100,
      sameTimeYesterday: Math.round(n(c.earn_same) * 100) / 100,
    },
    daily: (daily.rows as Array<Record<string, unknown>>).map((row) => ({
      day: String(row.day),
      clicks: n(row.clicks),
      conversions: n(row.conversions),
      earnings: Math.round(n(row.earnings) * 100) / 100,
    })),
    hourly,
  }
}
