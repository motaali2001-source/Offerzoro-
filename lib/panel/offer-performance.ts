import { sql } from "drizzle-orm"
import { unstable_cache } from "next/cache"
import { db } from "@/lib/db"
import { COUNTED_CONVERSION_SQL } from "@/lib/metrics"

export type OfferPerformance = {
  offerId: number | null
  name: string
  image: string | null
  clicks: number
  conversions: number
  earned: number
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(n) ? n : 0
}

/**
 * The publisher's best offers over the last 30 UTC days: clicks (tracking
 * links and offerwall), counted conversions and what they earned. Clicks are
 * only counted for the offers that made the list, so the read stays small.
 */
async function load(affiliateId: number, limit: number): Promise<OfferPerformance[]> {
  const res = await db.execute(sql`
    WITH conv AS (
      SELECT "offerId" AS id,
        max("offerName") AS name,
        count(*)::int AS conversions,
        coalesce(sum(payout), 0)::float AS earned
      FROM conversion
      WHERE "affiliateId" = ${affiliateId} AND "createdAt" >= current_date - 29 AND ${COUNTED_CONVERSION_SQL}
      GROUP BY "offerId", CASE WHEN "offerId" IS NULL THEN "offerName" END
      ORDER BY earned DESC
      LIMIT ${limit}
    ),
    clk AS (
      SELECT "offerId" AS id, count(*)::int AS clicks
      FROM (
        SELECT "offerId" FROM click
          WHERE "affiliateId" = ${affiliateId} AND "createdAt" >= current_date - 29
            AND "offerId" IN (SELECT id FROM conv WHERE id IS NOT NULL)
        UNION ALL
        SELECT oc."offerId" FROM offerwall_click oc
          JOIN offerwall w ON w.id = oc."offerwallId"
          WHERE w."affiliateId" = ${affiliateId} AND oc."createdAt" >= current_date - 29
            AND oc."offerId" IN (SELECT id FROM conv WHERE id IS NOT NULL)
      ) picked
      GROUP BY 1
    )
    SELECT conv.id, coalesce(o.name, conv.name, 'Offer') AS name, o.image,
      coalesce(clk.clicks, 0) AS clicks, conv.conversions, conv.earned
    FROM conv
    LEFT JOIN clk ON clk.id = conv.id
    LEFT JOIN offer o ON o.id = conv.id
    ORDER BY conv.earned DESC
  `)
  return (res.rows as Array<Record<string, unknown>>).map((r) => ({
    offerId: r.id == null ? null : num(r.id),
    name: String(r.name ?? "Offer"),
    image: (r.image as string | null) ?? null,
    clicks: num(r.clicks),
    conversions: num(r.conversions),
    earned: Math.round(num(r.earned) * 100) / 100,
  }))
}

/** Cached for two minutes per publisher; the dashboard table does not need to be live. */
export function offerPerformance(affiliateId: number, limit = 6) {
  return unstable_cache(() => load(affiliateId, limit), ["publisher-offer-performance", String(affiliateId), String(limit)], {
    revalidate: 120,
    tags: [`publisher-offers-${affiliateId}`],
  })()
}
