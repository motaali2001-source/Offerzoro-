"use server"

import { db } from "@/lib/db"
import { getRequestSession } from '@/lib/session'
import { click, conversion, offer, affiliateOffer, affiliate } from "@/lib/db/schema"
import { eq, and, gte, lte, sql, desc } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"

export async function getAdminStatistics(filters: {
  startDate?: string
  endDate?: string
  offerId?: number
  status?: string
  country?: string
}) {
  const session = await getRequestSession()
  if (!session?.user) return { error: "Unauthorized" }
  const startDate = filters.startDate ? new Date(`${filters.startDate}T00:00:00.000Z`) : new Date(Date.now() - 7 * 86400000)
  const endDate = filters.endDate ? new Date(`${filters.endDate}T23:59:59.999Z`) : new Date()
  const where = and(gte(conversion.createdAt, startDate), lte(conversion.createdAt, endDate), filters.offerId ? eq(conversion.offerId, filters.offerId) : undefined, filters.status ? eq(conversion.status, filters.status) : undefined, filters.country ? eq(conversion.country, filters.country) : undefined)
  const clickWhere = and(gte(click.createdAt, startDate), lte(click.createdAt, endDate), filters.offerId ? eq(click.offerId, filters.offerId) : undefined, filters.country ? eq(click.country, filters.country) : undefined)
  const [[clicks], [summary], daily, statuses, offers, countries, recent, offerOptions, countryOptions] = await Promise.all([
    db.select({ total: sql<number>`count(*)` }).from(click).where(clickWhere),
    db.select({ conversions: sql<number>`count(*)`, revenue: sql<number>`coalesce(sum(${conversion.revenue}::numeric),0)`, payout: sql<number>`coalesce(sum(${conversion.payout}::numeric),0)` }).from(conversion).where(where),
    db.select({ date: sql<string>`date(${conversion.createdAt})`, conversions: sql<number>`count(*)`, revenue: sql<number>`coalesce(sum(${conversion.revenue}::numeric),0)`, payout: sql<number>`coalesce(sum(${conversion.payout}::numeric),0)` }).from(conversion).where(where).groupBy(sql`date(${conversion.createdAt})`).orderBy(sql`date(${conversion.createdAt})`),
    db.select({ status: conversion.status, count: sql<number>`count(*)`, payout: sql<number>`coalesce(sum(${conversion.payout}::numeric),0)` }).from(conversion).where(and(gte(conversion.createdAt,startDate),lte(conversion.createdAt,endDate))).groupBy(conversion.status),
    db.select({ id: offer.id, name: offer.name }).from(offer).orderBy(offer.name),
    db.select({ country: conversion.country }).from(conversion).where(sql`${conversion.country} is not null`).groupBy(conversion.country),
    db.select({ id: conversion.id, date: conversion.createdAt, offer: sql<string>`coalesce(${offer.name}, ${conversion.offerName}, 'Unknown')`, country: conversion.country, status: conversion.status, payout: conversion.payout, revenue: conversion.revenue, transactionId: conversion.transactionId }).from(conversion).leftJoin(offer,eq(conversion.offerId,offer.id)).where(where).orderBy(desc(conversion.createdAt)).limit(100),
    db.select({ id: offer.id, name: offer.name }).from(offer).orderBy(offer.name),
    db.select({ country: conversion.country }).from(conversion).where(sql`${conversion.country} is not null`).groupBy(conversion.country),
  ])
  const totalClicks = Number(clicks?.total || 0)
  const totalConversions = Number(summary?.conversions || 0)
  const payout = Number(summary?.payout || 0)
  return { summary: { clicks: totalClicks, conversions: totalConversions, revenue: Number(summary?.revenue || 0).toFixed(2), payout: payout.toFixed(2), epc: totalClicks ? (payout / totalClicks).toFixed(2) : "0.00", conversionRate: totalClicks ? ((totalConversions / totalClicks) * 100).toFixed(2) : "0.00" }, dailyStats: daily.map((r) => ({ ...r, conversions: Number(r.conversions), revenue: Number(r.revenue), payout: Number(r.payout) })), statuses: statuses.map((r) => ({ ...r, count: Number(r.count), payout: Number(r.payout) })), offers: offerOptions, countries: countryOptions.map((r) => r.country).filter(Boolean), recent, dateRange: { start: filters.startDate || startDate.toISOString().slice(0,10), end: filters.endDate || endDate.toISOString().slice(0,10) } }
}

export async function getPublisherStatistics(filters: {
  startDate?: string
  endDate?: string
  offerId?: number
  status?: string
  country?: string
}) {
  const session = await getRequestSession()
  if (!session?.user) return { error: "Unauthorized" }

  // Get affiliate profile
  const [aff] = await db
    .select()
    .from(affiliate)
    .where(eq(affiliate.userId, session.user.id))
    .limit(1)

  if (!aff) return { error: "Publisher not found" }

  const now = new Date()
  const startDate = filters.startDate
    ? new Date(`${filters.startDate}T00:00:00.000Z`)
    : new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
  // Include the entire end day (up to 23:59:59.999) so same-day ranges and the
  // "Today" preset return results instead of an empty window.
  const endDate = filters.endDate
    ? new Date(`${filters.endDate}T23:59:59.999Z`)
    : now

  // Shared conversion filters
  const convFilters = and(
    eq(conversion.affiliateId, aff.id),
    gte(conversion.createdAt, startDate),
    lte(conversion.createdAt, endDate),
    filters.offerId ? eq(conversion.offerId, filters.offerId) : undefined,
    filters.status ? eq(conversion.status, filters.status) : undefined,
    filters.country ? eq(conversion.country, filters.country) : undefined,
  )

  // Get clicks
  const clicksQuery = db
    .select({ total: sql<number>`count(*)` })
    .from(click)
    .where(
      and(
        eq(click.affiliateId, aff.id),
        gte(click.createdAt, startDate),
        lte(click.createdAt, endDate),
        filters.offerId ? eq(click.offerId, filters.offerId) : undefined,
        filters.country ? eq(click.country, filters.country) : undefined,
      )
    )

  // Get conversions summary (respecting status filter)
  const conversionsQuery = db
    .select({
      total: sql<number>`count(*)`,
      // A publisher's revenue is their payout; OfferZoro's gross never reaches them.
      totalRevenue: sql<number>`COALESCE(sum(payout::numeric), 0)`,
      totalPayout: sql<number>`COALESCE(sum(payout::numeric), 0)`,
    })
    .from(conversion)
    .where(convFilters)

  // Conversions grouped by status (ignores the status filter so all buckets show)
  const statusFilters = and(
    eq(conversion.affiliateId, aff.id),
    gte(conversion.createdAt, startDate),
    lte(conversion.createdAt, endDate),
    filters.offerId ? eq(conversion.offerId, filters.offerId) : undefined,
    filters.country ? eq(conversion.country, filters.country) : undefined,
  )

  const conversionsByStatus = await db
    .select({
      status: conversion.status,
      count: sql<number>`count(*)`,
      revenue: sql<number>`COALESCE(sum(payout::numeric), 0)`,
      payout: sql<number>`COALESCE(sum(payout::numeric), 0)`,
    })
    .from(conversion)
    .where(statusFilters)
    .groupBy(conversion.status)

  // Daily stats for chart
  const dailyStats = await db
    .select({
      date: sql<string>`DATE(${conversion.createdAt})`,
      conversions: sql<number>`count(*)`,
      revenue: sql<number>`COALESCE(sum(payout::numeric), 0)`,
      payout: sql<number>`COALESCE(sum(payout::numeric), 0)`,
    })
    .from(conversion)
    .where(convFilters)
    .groupBy(sql`DATE(${conversion.createdAt})`)
    .orderBy(sql`DATE(${conversion.createdAt})`)

  // Top offers
  const topOffers = await db
    .select({
      offerId: conversion.offerId,
      offerName: sql<string>`COALESCE(MAX(${offer.name}), MAX(${conversion.offerName}), 'Unknown')`,
      offerImage: sql<string | null>`MAX(${offer.image})`,
      conversions: sql<number>`count(*)`,
      revenue: sql<number>`COALESCE(sum(${conversion.payout}::numeric), 0)`,
      payout: sql<number>`COALESCE(sum(${conversion.payout}::numeric), 0)`,
    })
    .from(conversion)
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .where(convFilters)
    .groupBy(conversion.offerId)
    .orderBy(desc(sql`COALESCE(sum(${conversion.payout}::numeric), 0)`))
    .limit(10)

  // Country breakdown
  const countryStats = await db
    .select({
      country: sql<string>`COALESCE(${conversion.country}, 'US')`,
      conversions: sql<number>`count(*)`,
      revenue: sql<number>`COALESCE(sum(${conversion.payout}::numeric), 0)`,
      payout: sql<number>`COALESCE(sum(${conversion.payout}::numeric), 0)`,
    })
    .from(conversion)
    .where(convFilters)
    .groupBy(sql`COALESCE(${conversion.country}, 'US')`)
    .orderBy(desc(sql`COALESCE(sum(${conversion.payout}::numeric), 0)`))
    .limit(20)

  // Distinct countries (for the filter dropdown) - across the affiliate's conversions
  const countryOptionsRows = await db
    .select({ country: conversion.country })
    .from(conversion)
    .where(and(eq(conversion.affiliateId, aff.id), sql`${conversion.country} IS NOT NULL`))
    .groupBy(conversion.country)

  // Detailed conversions table (most recent first)
  const recentConversions = await db
    .select({
      id: conversion.id,
      offerId: conversion.offerId,
      offerName: offer.name,
      offerImage: offer.image,
      storedOfferName: conversion.offerName,
      status: conversion.status,
      revenue: conversion.payout,
      payout: conversion.payout,
      country: conversion.country,
      transactionId: conversion.transactionId,
      createdAt: conversion.createdAt,
    })
    .from(conversion)
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .where(convFilters)
    .orderBy(desc(conversion.createdAt))
    .limit(100)

  // My offers for filter dropdown
  const myOffers = await db
    .select({ id: offer.id, name: offer.name })
    .from(affiliateOffer)
    .innerJoin(offer, eq(affiliateOffer.offerId, offer.id))
    .where(eq(affiliateOffer.affiliateId, aff.id))

  const [clicksResult] = await clicksQuery
  const [conversionsResult] = await conversionsQuery

  const totalClicks = Number(clicksResult?.total || 0)
  const totalConversions = Number(conversionsResult?.total || 0)
  const totalPayout = Number(conversionsResult?.totalPayout || 0)
  const totalRevenue = Number(conversionsResult?.totalRevenue || 0)
  const epc = totalClicks > 0 ? (totalPayout / totalClicks).toFixed(4) : "0.00"
  const avgPayout = totalConversions > 0 ? (totalPayout / totalConversions).toFixed(2) : "0.00"

  return {
    summary: {
      clicks: totalClicks,
      conversions: totalConversions,
      revenue: totalRevenue.toFixed(2),
      payout: totalPayout.toFixed(2),
      epc,
      avgPayout,
      conversionRate: totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(2) : "0.00",
    },
    conversionsByStatus: conversionsByStatus.map((s) => ({
      status: s.status,
      count: Number(s.count),
      revenue: Number(s.revenue).toFixed(2),
      payout: Number(s.payout).toFixed(2),
    })),
    dailyStats: dailyStats.map((d) => ({
      date: d.date,
      conversions: Number(d.conversions),
      revenue: Number(d.revenue),
      payout: Number(d.payout),
    })),
    topOffers: topOffers.map((o) => ({
      offerId: o.offerId,
      offerName: o.offerName || "Unknown",
      offerImage: o.offerImage || null,
      conversions: Number(o.conversions),
      revenue: Number(o.revenue).toFixed(2),
      payout: Number(o.payout).toFixed(2),
    })),
    countryStats: countryStats.map((c) => ({
      country: c.country,
      conversions: Number(c.conversions),
      revenue: Number(c.revenue).toFixed(2),
      payout: Number(c.payout).toFixed(2),
    })),
    recentConversions: recentConversions.map((c) => ({
      id: c.id,
      offerId: c.offerId,
      offerName: c.offerName || c.storedOfferName || "Unknown",
      offerImage: c.offerImage || null,
      status: c.status,
      revenue: Number(c.revenue).toFixed(2),
      payout: Number(c.payout).toFixed(2),
      country: c.country || "US",
      transactionId: c.transactionId,
      createdAt: c.createdAt ? c.createdAt.toISOString() : "",
    })),
    countryOptions: countryOptionsRows.map((c) => c.country).filter(Boolean) as string[],
    myOffers,
    dateRange: {
      start: startDate.toISOString().split("T")[0],
      end: endDate.toISOString().split("T")[0],
    },
  }
}
