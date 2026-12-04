'use server'

import { auth } from '@/lib/auth'
import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { affiliate, offer, click, conversion, payout, affiliateOffer, offerwallClick, offerwall, user } from '@/lib/db/schema'
import { and, desc, eq, sql, gte, lte, count } from 'drizzle-orm'
import { COUNTED_CONVERSION_SQL, REAL_CONVERSION_SQL } from '@/lib/metrics'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

async function getUserId() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

// Returns the session user id along with whether they are a platform admin.
// Admins see platform-wide aggregates; regular users see only their own data.
// Role is read from the database (source of truth), matching app/actions/admin.ts.
async function getSessionContext() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  const [u] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, session.user.id))
  return {
    userId: session.user.id,
    isAdmin: u?.role === 'admin',
  }
}

// ==================== AFFILIATES ====================

export async function getAffiliates() {
  // Admins manage every publisher on the platform; anyone else only sees rows they own.
  const { userId, isAdmin } = await getSessionContext()
  return db
    .select()
    .from(affiliate)
    .where(isAdmin ? undefined : eq(affiliate.userId, userId))
    .orderBy(desc(affiliate.createdAt))
}

export async function getAffiliate(id: number) {
  const { userId, isAdmin } = await getSessionContext()
  const [result] = await db
    .select()
    .from(affiliate)
    .where(isAdmin ? eq(affiliate.id, id) : and(eq(affiliate.id, id), eq(affiliate.userId, userId)))
  return result
}

export async function createAffiliate(data: {
  name: string
  email: string
  company?: string
  website?: string
  commission?: number
  payoutMethod?: string
  payoutDetails?: string
}) {
  const userId = await getUserId()
  const [result] = await db
    .insert(affiliate)
    .values({
      ...data,
      userId,
      commission: data.commission?.toString() ?? '10.00',
      status: 'pending',
    })
    .returning()
  // The public publisher ID is the account number.
  const [numbered] = await db
    .update(affiliate)
    .set({ visibleAffId: String(result.id) })
    .where(eq(affiliate.id, result.id))
    .returning()
  revalidatePath('/dashboard/affiliates')
  return numbered ?? result
}

export async function updateAffiliate(id: number, data: Partial<{
  name: string
  email: string
  company: string
  website: string
  status: string
  commission: number
  payoutMethod: string
  payoutDetails: string
  postbackUrl: string
}>) {
  const userId = await getUserId()
  const updateData: Record<string, unknown> = { ...data, updatedAt: new Date() }
  if (data.commission !== undefined) {
    updateData.commission = data.commission.toString()
  }
  if (data.postbackUrl !== undefined) {
    updateData.postbackUrl = data.postbackUrl.trim() || null
  }
  const [result] = await db
    .update(affiliate)
    .set(updateData)
    .where(and(eq(affiliate.id, id), eq(affiliate.userId, userId)))
    .returning()
  revalidatePath('/dashboard/affiliates')
  revalidatePath(`/dashboard/affiliates/${id}`)
  return result
}

export async function deleteAffiliate(id: number) {
  const userId = await getUserId()
  await db.delete(affiliate).where(and(eq(affiliate.id, id), eq(affiliate.userId, userId)))
  revalidatePath('/dashboard/affiliates')
}

// ==================== OFFERS ====================

export async function getOffers() {
  const userId = await getUserId()
  return db
    .select()
    .from(offer)
    .where(eq(offer.userId, userId))
    .orderBy(desc(offer.createdAt))
}

export async function getOffer(id: number) {
  const userId = await getUserId()
  const [result] = await db
    .select()
    .from(offer)
    .where(and(eq(offer.id, id), eq(offer.userId, userId)))
  return result
}

export async function createOffer(data: {
  name: string
  description?: string
  url: string
  previewUrl?: string
  image?: string
  category?: string
  payoutType?: string
  payoutAmount?: number
  publisherCutPercent?: number | null
  conversionGoal?: string
  conversionEvents?: { id: string; action: string }[]
  countries?: string[]
  allowedTrafficSources?: string[]
  dailyCap?: number
  totalCap?: number
  startDate?: Date
  endDate?: Date
  requiresApproval?: boolean
}) {
  const userId = await getUserId()
  const { publisherCutPercent, ...rest } = data
  const [result] = await db
    .insert(offer)
    .values({
      ...rest,
      userId,
      payoutAmount: data.payoutAmount?.toString() ?? '0',
      // Per-offer platform cut. null / undefined => fall back to the platform default.
      publisherCutPercent:
        publisherCutPercent === null || publisherCutPercent === undefined
          ? null
          : Math.min(100, Math.max(0, publisherCutPercent)).toString(),
      conversionEvents: data.conversionEvents ?? [],
      requiresApproval: data.requiresApproval ?? true,
      status: 'draft',
    })
    .returning()
  revalidatePath('/dashboard/offers')
  return result
}

export async function updateOffer(id: number, data: Partial<{
  name: string
  description: string
  url: string
  previewUrl: string
  image: string
  category: string
  status: string
  payoutType: string
  payoutAmount: number
  publisherCutPercent: number | null
  conversionGoal: string
  countries: string[]
  allowedTrafficSources: string[]
  dailyCap: number
  totalCap: number
  startDate: Date
  endDate: Date
  requiresApproval: boolean
}>) {
  const userId = await getUserId()
  const updateData: Record<string, unknown> = { ...data, updatedAt: new Date() }
  if (data.payoutAmount !== undefined) {
    updateData.payoutAmount = data.payoutAmount.toString()
  }
  if (data.publisherCutPercent !== undefined) {
    updateData.publisherCutPercent =
      data.publisherCutPercent === null
        ? null
        : Math.min(100, Math.max(0, data.publisherCutPercent)).toString()
  }
  const [result] = await db
    .update(offer)
    .set(updateData)
    .where(and(eq(offer.id, id), eq(offer.userId, userId)))
    .returning()
  revalidatePath('/dashboard/offers')
  revalidatePath(`/dashboard/offers/${id}`)
  return result
}

export async function deleteOffer(id: number) {
  const userId = await getUserId()
  await db.delete(offer).where(and(eq(offer.id, id), eq(offer.userId, userId)))
  revalidatePath('/dashboard/offers')
}

// ==================== AFFILIATE OFFERS (Assignments) ====================

export async function assignOfferToAffiliate(affiliateId: number, offerId: number, customCommission?: number) {
  const userId = await getUserId()
  const trackingLink = `${process.env.NEXT_PUBLIC_APP_URL || ''}/track/${offerId}/${affiliateId}/${generateClickId()}`
  
  const [result] = await db
    .insert(affiliateOffer)
    .values({
      userId,
      affiliateId,
      offerId,
      customCommission: customCommission?.toString(),
      trackingLink,
      status: 'active',
    })
    .returning()
  revalidatePath('/dashboard/affiliates')
  revalidatePath('/dashboard/offers')
  return result
}

export async function getAffiliateOffers(affiliateId: number) {
  const { userId, isAdmin } = await getSessionContext()
  return db
    .select({
      id: affiliateOffer.id,
      offerId: affiliateOffer.offerId,
      offerName: offer.name,
      trackingLink: affiliateOffer.trackingLink,
      customCommission: affiliateOffer.customCommission,
      status: affiliateOffer.status,
    })
    .from(affiliateOffer)
    .innerJoin(offer, eq(affiliateOffer.offerId, offer.id))
    .where(isAdmin
      ? eq(affiliateOffer.affiliateId, affiliateId)
      : and(eq(affiliateOffer.affiliateId, affiliateId), eq(affiliateOffer.userId, userId)))
}

// ==================== CLICKS ====================

export async function getClicks(filters?: { affiliateId?: number; offerId?: number; startDate?: Date; endDate?: Date }) {
  const userId = await getUserId()
  const conditions = [eq(click.userId, userId)]
  
  if (filters?.affiliateId) conditions.push(eq(click.affiliateId, filters.affiliateId))
  if (filters?.offerId) conditions.push(eq(click.offerId, filters.offerId))
  if (filters?.startDate) conditions.push(gte(click.createdAt, filters.startDate))
  if (filters?.endDate) conditions.push(lte(click.createdAt, filters.endDate))
  
  return db
    .select()
    .from(click)
    .where(and(...conditions))
    .orderBy(desc(click.createdAt))
    .limit(1000)
}

export async function recordClick(data: {
  affiliateId: number
  offerId: number
  ipAddress?: string
  userAgent?: string
  country?: string
  city?: string
  device?: string
  browser?: string
  os?: string
  referrer?: string
  subId1?: string
  subId2?: string
  subId3?: string
  subId4?: string
  subId5?: string
}) {
  const userId = await getUserId()
  const clickId = generateClickId()
  
  const [result] = await db
    .insert(click)
    .values({
      ...data,
      userId,
      clickId,
    })
    .returning()
  
  // Update affiliate and offer click counts
  await db
    .update(affiliate)
    .set({ totalClicks: sql`${affiliate.totalClicks} + 1` })
    .where(and(eq(affiliate.id, data.affiliateId), eq(affiliate.userId, userId)))
  
  await db
    .update(offer)
    .set({ totalClicks: sql`${offer.totalClicks} + 1` })
    .where(and(eq(offer.id, data.offerId), eq(offer.userId, userId)))
  
  return result
}

// ==================== CONVERSIONS ====================

export async function getConversions(filters?: { affiliateId?: number; offerId?: number; status?: string; startDate?: Date; endDate?: Date }) {
  const userId = await getUserId()
  const conditions = [eq(conversion.userId, userId)]
  
  if (filters?.affiliateId) conditions.push(eq(conversion.affiliateId, filters.affiliateId))
  if (filters?.offerId) conditions.push(eq(conversion.offerId, filters.offerId))
  if (filters?.status) conditions.push(eq(conversion.status, filters.status))
  if (filters?.startDate) conditions.push(gte(conversion.createdAt, filters.startDate))
  if (filters?.endDate) conditions.push(lte(conversion.createdAt, filters.endDate))
  
  return db
    .select()
    .from(conversion)
    .where(and(...conditions))
    .orderBy(desc(conversion.createdAt))
    .limit(1000)
}

export async function recordConversion(data: {
  affiliateId: number
  offerId: number
  clickId: string
  transactionId?: string
  revenue?: number
  payout?: number
  country?: string
  ipAddress?: string
  externalOfferId?: string
  externalUserId?: string
  offerName?: string
  sub1?: string
  sub2?: string
  sub3?: string
  sub4?: string
  sub5?: string
  rawPostback?: string
  publisherEarned?: number
  userReward?: number
}) {
  const userId = await getUserId()
  
  // Fetch the original click to get sub parameters if not provided
  let clickData = null
  if (!data.sub1 || !data.sub2) {
    const clickResults = await db
      .select()
      .from(click)
      .where(eq(click.clickId, data.clickId))
      .limit(1)
    clickData = clickResults[0]
  }
  
  const [result] = await db
    .insert(conversion)
    .values({
      ...data,
      userId,
      revenue: data.revenue?.toString() ?? '0',
      payout: data.payout?.toString() ?? '0',
      status: 'pending',
      // Use provided sub values or fall back to click data
      sub1: data.sub1 || clickData?.subId1,
      sub2: data.sub2 || clickData?.subId2,
      sub3: data.sub3 || clickData?.subId3,
      sub4: data.sub4 || clickData?.subId4,
      sub5: data.sub5 || clickData?.subId5,
      publisherEarned: data.publisherEarned?.toString(),
      userReward: data.userReward?.toString(),
    })
    .returning()
  
  // Update affiliate stats
  await db
    .update(affiliate)
    .set({
      totalConversions: sql`${affiliate.totalConversions} + 1`,
      totalEarnings: sql`${affiliate.totalEarnings} + ${data.payout ?? 0}`,
      balance: sql`${affiliate.balance} + ${data.payout ?? 0}`,
    })
    .where(and(eq(affiliate.id, data.affiliateId), eq(affiliate.userId, userId)))
  
  // Update offer stats
  await db
    .update(offer)
    .set({
      totalConversions: sql`${offer.totalConversions} + 1`,
      totalRevenue: sql`${offer.totalRevenue} + ${data.revenue ?? 0}`,
    })
    .where(and(eq(offer.id, data.offerId), eq(offer.userId, userId)))
  
  return result
}

export async function updateConversionStatus(id: number, status: string) {
  const userId = await getUserId()
  const [result] = await db
    .update(conversion)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(conversion.id, id), eq(conversion.userId, userId)))
    .returning()
  revalidatePath('/dashboard/tracking')
  return result
}

// ==================== PAYOUTS ====================

export async function getPayouts(filters?: { affiliateId?: number; status?: string }) {
  const userId = await getUserId()
  const conditions = [eq(payout.userId, userId)]
  
  if (filters?.affiliateId) conditions.push(eq(payout.affiliateId, filters.affiliateId))
  if (filters?.status) conditions.push(eq(payout.status, filters.status))
  
  return db
    .select()
    .from(payout)
    .where(and(...conditions))
    .orderBy(desc(payout.createdAt))
}

export async function createPayout(data: {
  affiliateId: number
  amount: number
  method?: string
  notes?: string
}) {
  const userId = await getUserId()
  
  const [result] = await db
    .insert(payout)
    .values({
      ...data,
      userId,
      amount: data.amount.toString(),
      status: 'pending',
    })
    .returning()
  
  // Deduct from affiliate balance
  await db
    .update(affiliate)
    .set({ balance: sql`${affiliate.balance} - ${data.amount}` })
    .where(and(eq(affiliate.id, data.affiliateId), eq(affiliate.userId, userId)))
  
  revalidatePath('/dashboard/payouts')
  revalidatePath('/dashboard/affiliates')
  return result
}

export async function updatePayoutStatus(id: number, status: string, transactionId?: string) {
  const userId = await getUserId()
  const [result] = await db
    .update(payout)
    .set({
      status,
      transactionId,
      processedAt: status === 'completed' ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(and(eq(payout.id, id), eq(payout.userId, userId)))
    .returning()
  revalidatePath('/dashboard/payouts')
  return result
}

// ==================== DASHBOARD STATS ====================

export async function getDashboardStats() {
  const { userId, isAdmin } = await getSessionContext()

  // Admins see platform-wide totals (all offers, all publishers, AdBreak-synced
  // offers, and offerwall conversions). Regular users see only their own data.
  const affiliateWhere = isAdmin ? undefined : eq(affiliate.userId, userId)
  const offerWhere = isAdmin ? undefined : eq(offer.userId, userId)
  const clickWhere = isAdmin ? undefined : eq(click.userId, userId)
  const conversionWhere = isAdmin ? undefined : eq(conversion.userId, userId)
  const payoutWhere = isAdmin ? undefined : eq(payout.userId, userId)

  const [affiliateStats] = await db
    .select({
      total: count(),
      active: sql<number>`count(*) filter (where status = 'active')`,
    })
    .from(affiliate)
    .where(affiliateWhere)
  
  const [offerStats] = await db
    .select({
      total: count(),
      active: sql<number>`count(*) filter (where status = 'active')`,
    })
    .from(offer)
    .where(offerWhere)
  
  const [trackingClicks] = await db
    .select({
      total: count(),
      today: sql<number>`count(*) filter (where "createdAt" >= current_date)`,
    })
    .from(click)
    .where(clickWhere)

  // Offerwall clicks count as traffic too. Leaving them out made the
  // conversion rate and EPC wildly high (offerwall conversions were counted,
  // their clicks were not).
  const [wallClicks] = await db
    .select({
      total: count(),
      today: sql<number>`count(*) filter (where ${offerwallClick.createdAt} >= current_date)`,
    })
    .from(offerwallClick)
    .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
    .innerJoin(affiliate, eq(offerwall.affiliateId, affiliate.id))
    .where(affiliateWhere)

  const clickStats = {
    total: Number(trackingClicks?.total ?? 0) + Number(wallClicks?.total ?? 0),
    today: Number(trackingClicks?.today ?? 0) + Number(wallClicks?.today ?? 0),
  }

  // Revenue/payout totals exclude REJECTED conversions and the fake rows the
  // publisher "Test postback" button used to save (they were all approved $1).
  const [conversionStats] = await db
    .select({
      total: sql<number>`count(*) filter (where status <> 'rejected')`,
      pending: sql<number>`count(*) filter (where status = 'pending')`,
      approved: sql<number>`count(*) filter (where status = 'approved')`,
      rejected: sql<number>`count(*) filter (where status = 'rejected')`,
      totalRevenue: sql<number>`coalesce(sum(revenue::numeric) filter (where status <> 'rejected'), 0)`,
      totalPayout: sql<number>`coalesce(sum(payout::numeric) filter (where status <> 'rejected'), 0)`,
    })
    .from(conversion)
    .where(and(conversionWhere, REAL_CONVERSION_SQL))
  
  const [payoutStats] = await db
    .select({
      pending: sql<number>`coalesce(sum(amount::numeric) filter (where status = 'pending'), 0)`,
      completed: sql<number>`coalesce(sum(amount::numeric) filter (where status = 'completed'), 0)`,
    })
    .from(payout)
    .where(payoutWhere)
  
  return {
    affiliates: affiliateStats,
    offers: offerStats,
    clicks: clickStats,
    conversions: conversionStats,
    payouts: payoutStats,
  }
}

export async function getRevenueChartData(days: number = 30) {
  const { userId, isAdmin } = await getSessionContext()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)
  
  const data = await db
    .select({
      date: sql<string>`date_trunc('day', "createdAt")::date`,
      revenue: sql<number>`coalesce(sum(revenue::numeric), 0)`,
      payout: sql<number>`coalesce(sum(payout::numeric), 0)`,
      conversions: count(),
    })
    .from(conversion)
    .where(and(
      isAdmin ? undefined : eq(conversion.userId, userId),
      gte(conversion.createdAt, startDate),
      COUNTED_CONVERSION_SQL,
    ))
    .groupBy(sql`date_trunc('day', "createdAt")::date`)
    .orderBy(sql`date_trunc('day', "createdAt")::date`)
  
  return data
}

// Top publishers by earnings, computed from their conversions. Admins see the
// whole platform (the old version only listed affiliates created under the
// admin's own login and sorted by a counter that drifted from reality).
export async function getTopAffiliates(limit: number = 5) {
  const { userId, isAdmin } = await getSessionContext()
  const earnings = sql<string>`coalesce(sum(${conversion.payout}::numeric), 0)`
  return db
    .select({
      id: affiliate.id,
      name: affiliate.name,
      email: affiliate.email,
      totalEarnings: earnings,
      totalConversions: sql<number>`count(${conversion.id})::int`,
    })
    .from(affiliate)
    .leftJoin(conversion, and(eq(conversion.affiliateId, affiliate.id), COUNTED_CONVERSION_SQL))
    .where(isAdmin ? undefined : eq(affiliate.userId, userId))
    .groupBy(affiliate.id, affiliate.name, affiliate.email)
    .orderBy(desc(earnings))
    .limit(limit)
}

// Top offers by revenue, computed from conversions. Admins see every offer,
// including network-synced ones (AdBreak etc.), which the old version left out.
export async function getTopOffers(limit: number = 5) {
  const { userId, isAdmin } = await getSessionContext()
  const revenue = sql<string>`coalesce(sum(${conversion.revenue}::numeric), 0)`
  return db
    .select({
      id: offer.id,
      name: offer.name,
      totalRevenue: revenue,
      totalConversions: sql<number>`count(${conversion.id})::int`,
    })
    .from(offer)
    .leftJoin(conversion, and(eq(conversion.offerId, offer.id), COUNTED_CONVERSION_SQL))
    .where(isAdmin ? undefined : eq(offer.userId, userId))
    .groupBy(offer.id, offer.name)
    .orderBy(desc(revenue))
    .limit(limit)
}

// ==================== UTILITIES ====================

function generateClickId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`
}

// ==================== DETAIL PAGE FUNCTIONS ====================

export async function getOfferById(id: number) {
  const userId = await getUserId()
  const [result] = await db
    .select()
    .from(offer)
    .where(and(eq(offer.id, id), eq(offer.userId, userId)))
  return result
}

export async function getOfferAffiliates(offerId: number) {
  const userId = await getUserId()
  const results = await db
    .select({
      id: affiliateOffer.id,
      affiliateId: affiliateOffer.affiliateId,
      affiliateName: affiliate.name,
      affiliateEmail: affiliate.email,
      trackingLink: affiliateOffer.trackingLink,
      customCommission: affiliateOffer.customCommission,
      status: affiliateOffer.status,
      createdAt: affiliateOffer.createdAt,
    })
    .from(affiliateOffer)
    .innerJoin(affiliate, eq(affiliateOffer.affiliateId, affiliate.id))
    .where(and(
      eq(affiliateOffer.offerId, offerId),
      eq(affiliateOffer.userId, userId)
    ))
  return results
}

export async function getOfferConversions(offerId: number) {
  const userId = await getUserId()
  return db
    .select()
    .from(conversion)
    .where(and(
      eq(conversion.offerId, offerId),
      eq(conversion.userId, userId)
    ))
    .orderBy(desc(conversion.createdAt))
    .limit(100)
}

export async function getAffiliateById(id: number) {
  const { userId, isAdmin } = await getSessionContext()
  const [result] = await db
    .select()
    .from(affiliate)
    .where(isAdmin ? eq(affiliate.id, id) : and(eq(affiliate.id, id), eq(affiliate.userId, userId)))
  return result
}

export async function getAffiliatePayouts(affiliateId: number) {
  const { userId, isAdmin } = await getSessionContext()
  return db
    .select()
    .from(payout)
    .where(isAdmin
      ? eq(payout.affiliateId, affiliateId)
      : and(eq(payout.affiliateId, affiliateId), eq(payout.userId, userId)))
    .orderBy(desc(payout.createdAt))
}

export async function getPayoutsWithAffiliates() {
  const userId = await getUserId()
  return db
    .select({
      id: payout.id,
      amount: payout.amount,
      currency: payout.currency,
      method: payout.method,
      status: payout.status,
      transactionId: payout.transactionId,
      notes: payout.notes,
      processedAt: payout.processedAt,
      createdAt: payout.createdAt,
      affiliateId: payout.affiliateId,
      affiliateName: affiliate.name,
      affiliateEmail: affiliate.email,
    })
    .from(payout)
    .innerJoin(affiliate, eq(payout.affiliateId, affiliate.id))
    .where(eq(payout.userId, userId))
    .orderBy(desc(payout.createdAt))
}

export async function getAffiliatesForSelect() {
  const { userId, isAdmin } = await getSessionContext()
  return db
    .select({
      id: affiliate.id,
      name: affiliate.name,
      email: affiliate.email,
      balance: affiliate.balance,
    })
    .from(affiliate)
    .where(isAdmin
      ? eq(affiliate.status, 'active')
      : and(eq(affiliate.userId, userId), eq(affiliate.status, 'active')))
    .orderBy(affiliate.name)
}

export async function getClicksWithDetails() {
  const userId = await getUserId()
  return db
    .select({
      id: click.id,
      clickId: click.clickId,
      ipAddress: click.ipAddress,
      country: click.country,
      city: click.city,
      device: click.device,
      browser: click.browser,
      os: click.os,
      referrer: click.referrer,
      createdAt: click.createdAt,
      affiliateId: click.affiliateId,
      affiliateName: affiliate.name,
      offerId: click.offerId,
      offerName: offer.name,
    })
    .from(click)
    .innerJoin(affiliate, eq(click.affiliateId, affiliate.id))
    .innerJoin(offer, eq(click.offerId, offer.id))
    .where(eq(click.userId, userId))
    .orderBy(desc(click.createdAt))
    .limit(500)
}

export async function getConversionsWithDetails() {
  const userId = await getUserId()
  return db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      transactionId: conversion.transactionId,
      status: conversion.status,
      revenue: conversion.revenue,
      payout: conversion.payout,
      country: conversion.country,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
      affiliateId: conversion.affiliateId,
      affiliateName: affiliate.name,
      offerId: conversion.offerId,
      offerName: offer.name,
    })
    .from(conversion)
    .innerJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .innerJoin(offer, eq(conversion.offerId, offer.id))
    .where(eq(conversion.userId, userId))
    .orderBy(desc(conversion.createdAt))
    .limit(500)
}

export async function getRecentClicks(limit: number = 10) {
  const { userId, isAdmin } = await getSessionContext()
  return db
    .select({
      id: click.id,
      clickId: click.clickId,
      ipAddress: click.ipAddress,
      country: click.country,
      city: click.city,
      device: click.device,
      browser: click.browser,
      os: click.os,
      createdAt: click.createdAt,
      affiliateName: affiliate.name,
      offerName: offer.name,
      offerPayout: offer.payoutAmount,
    })
    .from(click)
    .innerJoin(affiliate, eq(click.affiliateId, affiliate.id))
    .innerJoin(offer, eq(click.offerId, offer.id))
    .where(isAdmin ? undefined : eq(click.userId, userId))
    .orderBy(desc(click.createdAt))
    .limit(limit)
}

export async function getRecentConversions(limit: number = 10) {
  const { userId, isAdmin } = await getSessionContext()
  // LEFT joins: unmatched postbacks (affiliate 0) and network conversions
  // without a local offer (offer 0) are real conversions and must show up.
  return db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      affiliateId: conversion.affiliateId,
      transactionId: conversion.transactionId,
      status: conversion.status,
      revenue: conversion.revenue,
      payout: conversion.payout,
      country: conversion.country,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
      affiliateName: sql<string>`coalesce(${affiliate.name}, 'Unmatched')`,
      visibleAffId: affiliate.visibleAffId,
      offerName: sql<string>`coalesce(${offer.name}, ${conversion.offerName}, 'Unknown offer')`,
    })
    .from(conversion)
    .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .where(and(isAdmin ? undefined : eq(conversion.userId, userId), REAL_CONVERSION_SQL))
    .orderBy(desc(conversion.createdAt))
    .limit(limit)
}

// ==================== OFFERWALL CLICKS ====================

export async function getOfferwallClicks(limit: number = 50) {
  const { userId, isAdmin } = await getSessionContext()
  
  // Get all offerwalls for publishers belonging to this admin
  const results = await db
    .select({
      id: offerwallClick.id,
      clickId: offerwallClick.clickId,
      externalUserId: offerwallClick.externalUserId,
      ipAddress: offerwallClick.ipAddress,
      status: offerwallClick.status,
      pointsAwarded: offerwallClick.pointsAwarded,
      createdAt: offerwallClick.createdAt,
      convertedAt: offerwallClick.convertedAt,
      offerwallId: offerwallClick.offerwallId,
      offerwallName: offerwall.name,
      offerwallApiKey: offerwall.apiKey,
      offerId: offerwallClick.offerId,
      offerName: offer.name,
      offerPayout: offer.payoutAmount,
      affiliateId: offerwall.affiliateId,
      affiliateName: affiliate.name,
    })
    .from(offerwallClick)
    .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
    .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
    .innerJoin(affiliate, eq(offerwall.affiliateId, affiliate.id))
    .where(isAdmin ? undefined : eq(affiliate.userId, userId))
    .orderBy(desc(offerwallClick.createdAt))
    .limit(limit)
  
  return results
}
