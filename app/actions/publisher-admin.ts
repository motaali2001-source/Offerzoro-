"use server"

import { requirePermission } from "@/lib/ops/access"
import { revalidatePath } from "next/cache"
import { desc, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliate, offerwall, payout } from "@/lib/db/schema"
import { requireAdminRole } from "@/lib/admin/guard"
import { balanceFor, type BalanceRow } from "@/lib/admin/ledger"
import { METHOD_INFO, normalizeMethod } from "@/lib/payouts/config"
import { postbackUrlProblem } from "@/lib/postback/url-guard"

const methodLabel = (m: string) => {
  const k = normalizeMethod(m)
  return k ? METHOD_INFO[k].label : m
}

// Everything an admin needs about one publisher, from conversions and payouts
// (not the running totals stored on the account, which can drift).

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

export interface PeriodMoney {
  clicks: number
  approved: number
  revenue: number
  earnings: number
  margin: number
  pending: number
  pendingEarnings: number
  reversed: number
  reversedEarnings: number
  rejected: number
}

export interface PublisherAdmin {
  profile: {
    id: number
    userId: string | null
    visibleAffId: string | null
    name: string
    email: string
    company: string | null
    website: string | null
    country: string | null
    status: string
    postbackUrl: string | null
    payoutMethod: string | null
    createdAt: string
  }
  last30: PeriodMoney
  lifetime: PeriodMoney
  balance: BalanceRow | null
  paidOut: number
  openRequests: { count: number; amount: number }
  payouts: { id: number; amount: number; method: string; status: string; createdAt: string; processedAt: string | null }[]
  recent: { id: number; offer: string; status: string; payout: number; revenue: number; createdAt: string }[]
  topOffers: { offerId: number; name: string; conversions: number; earnings: number }[]
  walls: { id: number; name: string; isActive: boolean }[]
}

async function periodMoney(affiliateId: number, since: Date | null): Promise<PeriodMoney> {
  const window = since ? sql`and "createdAt" >= ${since}` : sql``
  const [conv, clicks] = await Promise.all([
    db.execute(sql`
      select
        count(*) filter (where status = 'approved')::int as approved,
        coalesce(sum(coalesce(revenue, payout)::numeric) filter (where status = 'approved'), 0) as revenue,
        coalesce(sum(payout::numeric) filter (where status = 'approved'), 0) as earnings,
        count(*) filter (where status = 'pending')::int as pending,
        coalesce(sum(payout::numeric) filter (where status = 'pending'), 0) as pending_earnings,
        count(*) filter (where status = 'chargeback')::int as reversed,
        coalesce(sum(payout::numeric) filter (where status = 'chargeback'), 0) as reversed_earnings,
        count(*) filter (where status = 'rejected')::int as rejected
      from conversion
      where "affiliateId" = ${affiliateId} and coalesce("externalOfferId", '') <> 'publisher-postback-test' ${window}
    `),
    db.execute(sql`
      select
        (select count(*) from click where "affiliateId" = ${affiliateId} ${window})::int +
        (select count(*) from offerwall_click k join offerwall w on w.id = k."offerwallId"
          where w."affiliateId" = ${affiliateId} ${since ? sql`and k."createdAt" >= ${since}` : sql``})::int as clicks
    `),
  ])
  const c = rows(conv)[0] ?? {}
  const revenue = n(c.revenue)
  const earnings = n(c.earnings)
  return {
    clicks: n(rows(clicks)[0]?.clicks),
    approved: n(c.approved),
    revenue,
    earnings,
    margin: revenue - earnings,
    pending: n(c.pending),
    pendingEarnings: n(c.pending_earnings),
    reversed: n(c.reversed),
    reversedEarnings: n(c.reversed_earnings),
    rejected: n(c.rejected),
  }
}

export async function getPublisherAdmin(affiliateId: number): Promise<PublisherAdmin | null> {
  await requireAdminRole()
  if (!Number.isInteger(affiliateId)) return null
  const [pub] = await db.select().from(affiliate).where(eq(affiliate.id, affiliateId)).limit(1)
  if (!pub) return null

  const since30 = new Date(Date.now() - 30 * 86400000)
  const [last30, lifetime, balance, payoutAgg, payoutRows, recent, topOffers, walls] = await Promise.all([
    periodMoney(affiliateId, since30),
    periodMoney(affiliateId, null),
    balanceFor(affiliateId),
    db.execute(sql`
      select
        coalesce(sum(amount::numeric) filter (where status = 'completed'), 0) as paid,
        count(*) filter (where status in ('pending', 'approved', 'processing'))::int as open_n,
        coalesce(sum(amount::numeric) filter (where status in ('pending', 'approved', 'processing')), 0) as open_amount
      from payout where "affiliateId" = ${affiliateId}
    `),
    db.select().from(payout).where(eq(payout.affiliateId, affiliateId)).orderBy(desc(payout.createdAt)).limit(10),
    db.execute(sql`
      select c.id, coalesce(o.name, c."offerName", 'Unknown offer') as offer, c.status,
        coalesce(c.payout::numeric, 0) as payout, coalesce(c.revenue::numeric, c.payout::numeric, 0) as revenue, c."createdAt" as created_at
      from conversion c left join offer o on o.id = c."offerId"
      where c."affiliateId" = ${affiliateId} and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      order by c."createdAt" desc limit 10
    `),
    db.execute(sql`
      select c."offerId" as offer_id, coalesce(max(o.name), max(c."offerName"), 'Unknown offer') as name,
        count(*)::int as conversions, coalesce(sum(c.payout::numeric), 0) as earnings
      from conversion c left join offer o on o.id = c."offerId"
      where c."affiliateId" = ${affiliateId} and c.status = 'approved' and c."createdAt" >= ${since30}
      group by c."offerId" order by earnings desc limit 5
    `),
    db.select({ id: offerwall.id, name: offerwall.name, isActive: offerwall.isActive }).from(offerwall).where(eq(offerwall.affiliateId, affiliateId)),
  ])

  const p = rows(payoutAgg)[0] ?? {}
  return {
    profile: {
      id: pub.id,
      userId: pub.userId ?? null,
      visibleAffId: pub.visibleAffId ?? null,
      name: pub.name,
      email: pub.email,
      company: pub.company ?? null,
      website: pub.website ?? null,
      country: pub.country ?? null,
      status: pub.status,
      postbackUrl: pub.postbackUrl ?? null,
      payoutMethod: pub.payoutMethod ? methodLabel(pub.payoutMethod) : null,
      createdAt: new Date(pub.createdAt).toISOString(),
    },
    last30,
    lifetime,
    balance,
    paidOut: n(p.paid),
    openRequests: { count: n(p.open_n), amount: n(p.open_amount) },
    payouts: payoutRows.map((r) => ({
      id: r.id,
      amount: n(r.amount),
      method: methodLabel(r.method),
      status: r.status,
      createdAt: new Date(r.createdAt).toISOString(),
      processedAt: r.processedAt ? new Date(r.processedAt).toISOString() : null,
    })),
    recent: rows(recent).map((r) => ({
      id: Number(r.id),
      offer: String(r.offer),
      status: String(r.status),
      payout: n(r.payout),
      revenue: n(r.revenue),
      createdAt: new Date(String(r.created_at)).toISOString(),
    })),
    topOffers: rows(topOffers).map((r) => ({ offerId: Number(r.offer_id), name: String(r.name), conversions: n(r.conversions), earnings: n(r.earnings) })),
    walls: walls.map((w) => ({ id: w.id, name: w.name, isActive: !!w.isActive })),
  }
}

/** Override (or clear) where this publisher's postbacks are sent. */
export async function setPublisherPostbackUrl(affiliateId: number, url: string) {
  await requirePermission("publishers.manage")
  await requireAdminRole()
  const trimmed = (url || "").trim()
  if (trimmed && !/^https?:\/\/\S+$/i.test(trimmed)) return { error: "Use a full http:// or https:// address" as const }
  if (trimmed.length > 2000) return { error: "That URL is too long" as const }
  const problem = trimmed ? await postbackUrlProblem(trimmed) : null
  if (problem) return { error: problem }
  const [row] = await db
    .update(affiliate)
    .set({ postbackUrl: trimmed || null, updatedAt: new Date() })
    .where(eq(affiliate.id, affiliateId))
    .returning({ id: affiliate.id })
  if (!row) return { error: "Publisher not found" as const }
  revalidatePath(`/dashboard/affiliates/${affiliateId}`)
  return { ok: true as const }
}
