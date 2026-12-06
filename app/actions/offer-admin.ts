"use server"

import { eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { requireAdminRole } from "@/lib/admin/guard"
import { getDefaultPublisherCutPercent } from "@/lib/settings"
import { publisherPayout } from "@/lib/payout-rules"

// One offer from the admin's side: what AdBreak pays, what publishers see,
// and how it performed (approved conversions only).

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

export interface OfferAdmin {
  offer: {
    id: number
    name: string
    image: string | null
    category: string
    status: string
    url: string
    previewUrl: string | null
    payoutType: string
    gross: number
    publisherNet: number
    cutPercent: number | null
    defaultCut: number
    countries: string[]
    devices: string[]
    source: string | null
    externalId: string | null
  }
  last30: { clicks: number; approved: number; revenue: number; earnings: number; margin: number; pending: number; reversed: number }
  lifetime: { approved: number; revenue: number; margin: number }
  publishers: { affiliateId: number; name: string; conversions: number; earnings: number; clicks: number }[]
  recent: { id: number; publisher: string; affiliateId: number; status: string; revenue: number; payout: number; createdAt: string }[]
}

export async function getOfferAdmin(offerId: number): Promise<OfferAdmin | null> {
  await requireAdminRole()
  if (!Number.isInteger(offerId)) return null
  const [o] = await db.select().from(offer).where(eq(offer.id, offerId)).limit(1)
  if (!o) return null

  const since = new Date(Date.now() - 30 * 86400000)
  const [defaultCut, money, clicks, life, pubs, recent] = await Promise.all([
    getDefaultPublisherCutPercent().catch(() => 0),
    db.execute(sql`
      select
        count(*) filter (where status = 'approved')::int as approved,
        coalesce(sum(coalesce(revenue, payout)::numeric) filter (where status = 'approved'), 0) as revenue,
        coalesce(sum(payout::numeric) filter (where status = 'approved'), 0) as earnings,
        count(*) filter (where status = 'pending')::int as pending,
        count(*) filter (where status = 'chargeback')::int as reversed
      from conversion
      where "offerId" = ${offerId} and "createdAt" >= ${since} and coalesce("externalOfferId", '') <> 'publisher-postback-test'
    `),
    db.execute(sql`
      select (select count(*) from click where "offerId" = ${offerId} and "createdAt" >= ${since})::int +
             (select count(*) from offerwall_click where "offerId" = ${offerId} and "createdAt" >= ${since})::int as clicks
    `),
    db.execute(sql`
      select count(*)::int as approved,
        coalesce(sum(coalesce(revenue, payout)::numeric), 0) as revenue,
        coalesce(sum(coalesce(revenue, payout)::numeric - payout::numeric), 0) as margin
      from conversion where "offerId" = ${offerId} and status = 'approved'
    `),
    db.execute(sql`
      with conv as (
        select "affiliateId" as id, count(*)::int as conversions, coalesce(sum(payout::numeric), 0) as earnings
        from conversion where "offerId" = ${offerId} and status = 'approved' and "createdAt" >= ${since} group by 1
      ), clk as (
        select aff as id, count(*)::int as clicks from (
          select "affiliateId" as aff from click where "offerId" = ${offerId} and "createdAt" >= ${since}
          union all
          select w."affiliateId" as aff from offerwall_click k join offerwall w on w.id = k."offerwallId"
          where k."offerId" = ${offerId} and k."createdAt" >= ${since}
        ) t group by aff
      )
      select coalesce(conv.id, clk.id) as id, a.name, coalesce(conv.conversions, 0) as conversions,
        coalesce(conv.earnings, 0) as earnings, coalesce(clk.clicks, 0) as clicks
      from conv full outer join clk on clk.id = conv.id
      left join affiliate a on a.id = coalesce(conv.id, clk.id)
      order by earnings desc, clicks desc limit 10
    `),
    db.execute(sql`
      select c.id, c."affiliateId" as aff, coalesce(a.name, 'Publisher #' || c."affiliateId") as publisher, c.status,
        coalesce(c.revenue::numeric, c.payout::numeric, 0) as revenue, coalesce(c.payout::numeric, 0) as payout, c."createdAt" as created_at
      from conversion c left join affiliate a on a.id = c."affiliateId"
      where c."offerId" = ${offerId} and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      order by c."createdAt" desc limit 10
    `),
  ])

  const m = rows(money)[0] ?? {}
  const l = rows(life)[0] ?? {}
  const gross = n(o.payoutAmount)
  const revenue = n(m.revenue)
  const earnings = n(m.earnings)
  return {
    offer: {
      id: o.id,
      name: o.name,
      image: o.image ?? null,
      category: o.category,
      status: o.status,
      url: o.url,
      previewUrl: o.previewUrl ?? null,
      payoutType: o.payoutType,
      gross,
      publisherNet: publisherPayout(gross, o, { defaultCut }),
      cutPercent: o.publisherCutPercent === null || o.publisherCutPercent === undefined ? null : n(o.publisherCutPercent),
      defaultCut,
      countries: (o.countries ?? []).filter(Boolean),
      devices: (o.devices ?? []).filter(Boolean),
      source: o.externalSource ?? null,
      externalId: o.externalId ?? null,
    },
    last30: { clicks: n(rows(clicks)[0]?.clicks), approved: n(m.approved), revenue, earnings, margin: revenue - earnings, pending: n(m.pending), reversed: n(m.reversed) },
    lifetime: { approved: n(l.approved), revenue: n(l.revenue), margin: n(l.margin) },
    publishers: rows(pubs).map((r) => ({
      affiliateId: Number(r.id),
      name: String(r.name ?? `Publisher #${r.id}`),
      conversions: n(r.conversions),
      earnings: n(r.earnings),
      clicks: n(r.clicks),
    })),
    recent: rows(recent).map((r) => ({
      id: Number(r.id),
      affiliateId: Number(r.aff),
      publisher: String(r.publisher),
      status: String(r.status),
      revenue: n(r.revenue),
      payout: n(r.payout),
      createdAt: new Date(String(r.created_at)).toISOString(),
    })),
  }
}
