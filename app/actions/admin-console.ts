'use server'

import { and, desc, eq, gte, ilike, inArray, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { affiliate, click, conversion, offer, offerwall, offerwallClick, offerwallNetwork, payout } from '@/lib/db/schema'
import { isAdmin } from '@/lib/auth-utils'
import { COUNTED_CONVERSION_SQL } from '@/lib/metrics'

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Unauthorized')
}

export type AdminCounts = {
  pendingPublishers: number
  pendingConversions: number
  openPayouts: number
  networkErrors: number
}

/** Badge counts for the admin navigation. */
export async function getAdminCounts(): Promise<AdminCounts> {
  await requireAdmin()
  const [row] = await db.execute(sql`
    select
      (select count(*) from "affiliate" where "status" = 'pending')::int as "pendingPublishers",
      (select count(*) from "conversion" where "status" = 'pending')::int as "pendingConversions",
      (select count(*) from "payout" where "status" in ('pending', 'approved'))::int as "openPayouts",
      (select count(*) from "offerwall_network" where "isActive" = true and "lastSyncStatus" = 'error')::int as "networkErrors"
  `).then((r) => (r as unknown as { rows: AdminCounts[] }).rows)
  return {
    pendingPublishers: Number(row?.pendingPublishers || 0),
    pendingConversions: Number(row?.pendingConversions || 0),
    openPayouts: Number(row?.openPayouts || 0),
    networkErrors: Number(row?.networkErrors || 0),
  }
}

export type AdminSearchResult = {
  type: 'publisher' | 'offer' | 'conversion' | 'payout'
  id: number
  title: string
  subtitle: string
  href: string
}

/** One search box for publishers, offers, conversions (click / transaction IDs) and payouts. */
export async function adminSearch(query: string): Promise<AdminSearchResult[]> {
  await requireAdmin()
  const q = query.trim()
  if (q.length < 2) return []
  const like = `%${q}%`
  const asNumber = /^\d{1,9}$/.test(q) ? parseInt(q, 10) : null

  const [publishers, offers, conversions, payouts] = await Promise.all([
    db
      .select({ id: affiliate.id, name: affiliate.name, email: affiliate.email, status: affiliate.status, visibleAffId: affiliate.visibleAffId })
      .from(affiliate)
      .where(
        or(
          ilike(affiliate.name, like),
          ilike(affiliate.email, like),
          ilike(affiliate.company, like),
          ilike(affiliate.visibleAffId, like),
          ...(asNumber !== null ? [eq(affiliate.id, asNumber)] : []),
        ),
      )
      .limit(6),
    db
      .select({ id: offer.id, name: offer.name, status: offer.status, payoutAmount: offer.payoutAmount })
      .from(offer)
      .where(or(ilike(offer.name, like), ilike(offer.externalId, like), ...(asNumber !== null ? [eq(offer.id, asNumber)] : [])))
      .limit(6),
    db
      .select({ id: conversion.id, clickId: conversion.clickId, transactionId: conversion.transactionId, status: conversion.status, payout: conversion.payout, offerName: conversion.offerName })
      .from(conversion)
      .where(or(ilike(conversion.clickId, like), ilike(conversion.transactionId, like), ...(asNumber !== null ? [eq(conversion.id, asNumber)] : [])))
      .orderBy(desc(conversion.createdAt))
      .limit(6),
    asNumber !== null || q.length >= 4
      ? db
          .select({ id: payout.id, amount: payout.amount, status: payout.status, transactionId: payout.transactionId })
          .from(payout)
          .where(or(ilike(payout.transactionId, like), ...(asNumber !== null ? [eq(payout.id, asNumber)] : [])))
          .limit(4)
      : Promise.resolve([] as { id: number; amount: string; status: string; transactionId: string | null }[]),
  ])

  return [
    ...publishers.map((p) => ({
      type: 'publisher' as const,
      id: p.id,
      title: p.name,
      subtitle: `${p.email} · ID ${p.visibleAffId ?? p.id} · ${p.status}`,
      href: `/dashboard/affiliates/${p.id}`,
    })),
    ...offers.map((o) => ({
      type: 'offer' as const,
      id: o.id,
      title: o.name,
      subtitle: `Offer #${o.id} · ${o.status} · $${Number(o.payoutAmount || 0).toFixed(2)}`,
      href: `/dashboard/offers/${o.id}`,
    })),
    ...conversions.map((c) => ({
      type: 'conversion' as const,
      id: c.id,
      title: c.offerName || `Conversion #${c.id}`,
      subtitle: `Click ${c.clickId}${c.transactionId ? ` · Tx ${c.transactionId}` : ''} · ${c.status} · $${Number(c.payout || 0).toFixed(2)}`,
      href: `/dashboard/conversions?search=${encodeURIComponent(c.clickId)}`,
    })),
    ...payouts.map((p) => ({
      type: 'payout' as const,
      id: p.id,
      title: `Payout #${p.id} · $${Number(p.amount || 0).toFixed(2)}`,
      subtitle: `${p.status}${p.transactionId ? ` · Tx ${p.transactionId}` : ''}`,
      href: `/dashboard/payouts`,
    })),
  ]
}

/** Numbers and queues for the admin command center. */
export async function getCommandCenter() {
  await requireAdmin()
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000)

  const [counts, [money], [clicks], recent, topPublishers, topOffers, networks] = await Promise.all([
    getAdminCounts(),
    db
      .select({
        revenueToday: sql<string>`coalesce(sum(case when ${conversion.createdAt} >= ${startOfToday} then ${conversion.revenue}::numeric end), 0)`,
        payoutToday: sql<string>`coalesce(sum(case when ${conversion.createdAt} >= ${startOfToday} then ${conversion.payout}::numeric end), 0)`,
        conversionsToday: sql<number>`count(*) filter (where ${conversion.createdAt} >= ${startOfToday})`,
        revenue7d: sql<string>`coalesce(sum(${conversion.revenue}::numeric), 0)`,
        payout7d: sql<string>`coalesce(sum(${conversion.payout}::numeric), 0)`,
        conversions7d: sql<number>`count(*)`,
      })
      .from(conversion)
      .where(and(gte(conversion.createdAt, sevenDaysAgo), COUNTED_CONVERSION_SQL)),
    db.execute(sql`
      select
        ((select count(*) from ${click} where ${click.createdAt} >= ${startOfToday}) +
         (select count(*) from ${offerwallClick} where ${offerwallClick.createdAt} >= ${startOfToday}))::int as "clicksToday"
    `).then((r) => (r as unknown as { rows: { clicksToday: number }[] }).rows),
    db
      .select({
        id: conversion.id,
        offerName: sql<string>`coalesce(${offer.name}, ${conversion.offerName}, 'Unknown')`,
        offerImage: offer.image,
        affiliateName: affiliate.name,
        affiliateId: conversion.affiliateId,
        payout: conversion.payout,
        revenue: conversion.revenue,
        status: conversion.status,
        createdAt: conversion.createdAt,
      })
      .from(conversion)
      .leftJoin(offer, eq(conversion.offerId, offer.id))
      .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
      .orderBy(desc(conversion.createdAt))
      .limit(8),
    db
      .select({
        affiliateId: conversion.affiliateId,
        name: sql<string>`max(${affiliate.name})`,
        conversions: sql<number>`count(*)`,
        payout: sql<string>`coalesce(sum(${conversion.payout}::numeric), 0)`,
      })
      .from(conversion)
      .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
      .where(and(gte(conversion.createdAt, sevenDaysAgo), COUNTED_CONVERSION_SQL))
      .groupBy(conversion.affiliateId)
      .orderBy(desc(sql`sum(${conversion.payout}::numeric)`))
      .limit(5),
    db
      .select({
        offerId: conversion.offerId,
        name: sql<string>`coalesce(max(${offer.name}), max(${conversion.offerName}), 'Unknown')`,
        image: sql<string | null>`max(${offer.image})`,
        conversions: sql<number>`count(*)`,
        revenue: sql<string>`coalesce(sum(${conversion.revenue}::numeric), 0)`,
      })
      .from(conversion)
      .leftJoin(offer, eq(conversion.offerId, offer.id))
      .where(and(gte(conversion.createdAt, sevenDaysAgo), COUNTED_CONVERSION_SQL))
      .groupBy(conversion.offerId)
      .orderBy(desc(sql`count(*)`))
      .limit(5),
    db
      .select({
        id: offerwallNetwork.id,
        name: offerwallNetwork.name,
        isActive: offerwallNetwork.isActive,
        lastSyncedAt: offerwallNetwork.lastSyncedAt,
        lastSyncStatus: offerwallNetwork.lastSyncStatus,
        lastSyncMessage: offerwallNetwork.lastSyncMessage,
        totalOffersSynced: offerwallNetwork.totalOffersSynced,
      })
      .from(offerwallNetwork)
      .orderBy(desc(offerwallNetwork.isActive), offerwallNetwork.name)
      .limit(8),
  ])

  const n = (v: unknown) => Number(v || 0)
  return {
    counts,
    today: {
      revenue: n(money?.revenueToday),
      payout: n(money?.payoutToday),
      margin: n(money?.revenueToday) - n(money?.payoutToday),
      conversions: n(money?.conversionsToday),
      clicks: n(clicks?.clicksToday),
    },
    week: {
      revenue: n(money?.revenue7d),
      payout: n(money?.payout7d),
      margin: n(money?.revenue7d) - n(money?.payout7d),
      conversions: n(money?.conversions7d),
    },
    recent: recent.map((r) => ({ ...r, payout: n(r.payout), revenue: n(r.revenue), createdAt: r.createdAt?.toISOString?.() ?? String(r.createdAt) })),
    topPublishers: topPublishers.map((t) => ({ ...t, conversions: n(t.conversions), payout: n(t.payout) })),
    topOffers: topOffers.map((t) => ({ ...t, conversions: n(t.conversions), revenue: n(t.revenue) })),
    networks: networks.map((w) => ({ ...w, lastSyncedAt: w.lastSyncedAt ? w.lastSyncedAt.toISOString() : null })),
  }
}

/** Suspend or reactivate a publisher account. */
export async function setPublisherStatus(affiliateId: number, status: 'active' | 'suspended') {
  await requireAdmin()
  if (!Number.isInteger(affiliateId) || !['active', 'suspended'].includes(status)) {
    return { error: 'Invalid request' as const }
  }
  const [row] = await db
    .update(affiliate)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(affiliate.id, affiliateId), inArray(affiliate.status, status === 'active' ? ['suspended', 'pending', 'rejected'] : ['active', 'pending'])))
    .returning({ id: affiliate.id, status: affiliate.status })
  if (!row) return { error: 'Nothing to change' as const }
  return { ok: true as const, status: row.status }
}

// ---------------------------------------------------------------------------
// Offerwall activity (real clicks and conversions from every publisher wall)
// ---------------------------------------------------------------------------

export interface OfferwallActivityRow {
  id: number
  clickId: string
  status: string
  points: number
  externalUserId: string
  country: string | null
  device: string | null
  createdAt: string
  convertedAt: string | null
  offerName: string | null
  offerImage: string | null
  wallName: string | null
  affiliateId: number | null
  publisherName: string | null
}

export async function getOfferwallActivity(opts: { search?: string; status?: string; limit?: number } = {}) {
  await requireAdmin()
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300)
  const q = opts.search?.trim()
  const like = q ? `%${q}%` : null

  const where = and(
    opts.status ? eq(offerwallClick.status, opts.status) : undefined,
    like
      ? or(
          ilike(offerwallClick.clickId, like),
          ilike(offerwallClick.externalUserId, like),
          ilike(offer.name, like),
          ilike(offerwall.name, like),
          ilike(affiliate.name, like),
        )
      : undefined,
  )

  const [rows, [summary]] = await Promise.all([
    db
      .select({
        id: offerwallClick.id,
        clickId: offerwallClick.clickId,
        status: offerwallClick.status,
        points: offerwallClick.pointsAwarded,
        externalUserId: offerwallClick.externalUserId,
        country: offerwallClick.country,
        device: offerwallClick.device,
        createdAt: offerwallClick.createdAt,
        convertedAt: offerwallClick.convertedAt,
        offerName: offer.name,
        offerImage: offer.image,
        wallName: offerwall.name,
        affiliateId: offerwall.affiliateId,
        publisherName: affiliate.name,
      })
      .from(offerwallClick)
      .leftJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
      .leftJoin(offer, eq(offerwallClick.offerId, offer.id))
      .leftJoin(affiliate, eq(offerwall.affiliateId, affiliate.id))
      .where(where)
      .orderBy(desc(offerwallClick.createdAt))
      .limit(limit),
    db
      .select({
        clicksToday: sql<number>`count(*) filter (where ${offerwallClick.createdAt} >= current_date)`,
        clicks30: sql<number>`count(*) filter (where ${offerwallClick.createdAt} >= now() - interval '30 days')`,
        convToday: sql<number>`count(*) filter (where ${offerwallClick.status} = 'converted' and coalesce(${offerwallClick.convertedAt}, ${offerwallClick.createdAt}) >= current_date)`,
        conv30: sql<number>`count(*) filter (where ${offerwallClick.status} = 'converted' and coalesce(${offerwallClick.convertedAt}, ${offerwallClick.createdAt}) >= now() - interval '30 days')`,
        points30: sql<number>`coalesce(sum(${offerwallClick.pointsAwarded}) filter (where ${offerwallClick.status} = 'converted' and coalesce(${offerwallClick.convertedAt}, ${offerwallClick.createdAt}) >= now() - interval '30 days'), 0)`,
      })
      .from(offerwallClick),
  ])

  const [walls] = await db
    .select({
      total: sql<number>`count(*)`,
      live: sql<number>`count(*) filter (where ${offerwall.isActive})`,
    })
    .from(offerwall)

  return {
    rows: rows.map((r) => ({
      ...r,
      points: r.points ?? 0,
      createdAt: new Date(r.createdAt).toISOString(),
      convertedAt: r.convertedAt ? new Date(r.convertedAt).toISOString() : null,
    })) as OfferwallActivityRow[],
    summary: {
      clicksToday: Number(summary?.clicksToday || 0),
      clicks30: Number(summary?.clicks30 || 0),
      convToday: Number(summary?.convToday || 0),
      conv30: Number(summary?.conv30 || 0),
      points30: Number(summary?.points30 || 0),
      walls: Number(walls?.total || 0),
      liveWalls: Number(walls?.live || 0),
    },
  }
}
