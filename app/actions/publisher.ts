'use server'

import { auth } from '@/lib/auth'
import { getRequestSession } from '@/lib/session'
import { isLiveOffer } from '@/lib/live-offers'
import { db } from '@/lib/db'
import { affiliate, offer, offerRequest, affiliateOffer, click, conversion, payout, offerwall, offerwallClick } from '@/lib/db/schema'
import { and, desc, eq, sql, ilike, gte, lte } from 'drizzle-orm'
import { headers } from 'next/headers'
import { cache } from 'react'
import { revalidatePath } from 'next/cache'
import { sendWelcomeEmail, sendPayoutRequestedEmail } from '@/lib/email'
import { getDefaultPublisherCutPercent } from '@/lib/settings'
import { money4, publisherPayout } from '@/lib/payout-rules'
import { sendTestPublisherPostback } from '@/lib/publisher-postback'
import { getPublisherMetrics } from '@/lib/metrics'

// Resolve the public-facing base URL for building absolute tracking links.
// Falls back through several env vars so links are never left as bare paths.
function getAppBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    'https://offerzoro.com'
  return raw.replace(/\/+$/, '')
}

// Get the current user's session
async function getSession() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  return session
}

// Get the affiliate profile linked to the current user (private helper).
// Looked up once per request: the layout and every section of a page ask for it.
const getPublisherProfileInternal = cache(async () => {
  const session = await getSession()
  const [profile] = await db
    .select()
    .from(affiliate)
    .where(eq(affiliate.email, session.user.email))
  return profile
})

export async function getRecentPublisherPostbacks() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  return db.select({
    id: conversion.id,
    clickId: conversion.clickId,
    offerName: conversion.offerName,
    payout: conversion.payout,
    status: conversion.postbackStatus,
  response: conversion.postbackResponse,
  url: conversion.postbackUrl,
  sentAt: conversion.postbackSentAt,
    createdAt: conversion.createdAt,
  }).from(conversion).where(eq(conversion.affiliateId, profile.id)).orderBy(desc(conversion.createdAt)).limit(8)
}

// ==================== PUBLISHER REGISTRATION ====================

export async function registerAsPublisher(data: {
  name: string
  company?: string
  website?: string
  payoutMethod?: string
  payoutDetails?: string
}) {
  console.log('[v0] registerAsPublisher called with data:', JSON.stringify(data))
  
  const session = await getSession()
  console.log('[v0] Session user:', session.user.email)
  
  // Check if already registered
  const [existing] = await db
    .select()
    .from(affiliate)
    .where(eq(affiliate.email, session.user.email))
  
  if (existing) {
    console.log('[v0] User already registered as publisher')
    throw new Error('You are already registered as a publisher')
  }
  
  // The publisher ID is the account number; it is set right after insert.
  // The placeholder only has to be unique for that moment.
  const visibleAffId = `new-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  
  // Create affiliate profile (auto-approved)
  const result = await db
    .insert(affiliate)
    .values({
      visibleAffId,
      userId: session.user.id,
      name: data.name,
      email: session.user.email,
      company: data.company,
      website: data.website,
      payoutMethod: data.payoutMethod || 'paypal',
      payoutDetails: data.payoutDetails,
      status: 'active',
      pendingBalance: '0',
      approvedBalance: '0',
    })
    .returning()

  const [newAffiliate] = await db
    .update(affiliate)
    .set({ visibleAffId: String(result[0].id) })
    .where(eq(affiliate.id, result[0].id))
    .returning()
  console.log('[v0] Affiliate created successfully:', newAffiliate.visibleAffId)
  
  // Send welcome email
  console.log('[v0] Attempting to send welcome email to:', session.user.email, 'name:', data.name)
  try {
    const emailResult = await sendWelcomeEmail(session.user.email, data.name)
    console.log('[v0] Email send result:', JSON.stringify(emailResult))
  } catch (emailError) {
    console.error('[v0] Failed to send welcome email:', emailError)
    // Don't throw - registration succeeded, email is secondary
  }
  
  revalidatePath('/publisher')
  return newAffiliate
}

// ==================== AVAILABLE OFFERS ====================

export async function getAvailableOffers() {
  // Get all active public offers that publishers can apply for
  const defaultCut = await getDefaultPublisherCutPercent()
  const [offers, customs] = await Promise.all([
    db.select().from(offer).where(and(eq(offer.status, 'active'), isLiveOffer)).orderBy(desc(offer.createdAt)),
    myCustomCommissions(),
  ])

  // Show only the publisher's own payout: the same number they are paid.
  return offers.map((o) => applyOfferCut(o, defaultCut, customs.get(o.id)))
}

export async function getOfferDetails(offerId: number) {
  const defaultCut = await getDefaultPublisherCutPercent()
  const [[result], customs] = await Promise.all([
    db.select().from(offer).where(and(eq(offer.id, offerId), eq(offer.status, 'active'), isLiveOffer)),
    myCustomCommissions(),
  ])
  return result ? applyOfferCut(result, defaultCut, customs.get(result.id)) : result
}

/** Custom commissions an admin gave the signed-in publisher, by offer. */
async function myCustomCommissions(): Promise<Map<number, string>> {
  const profile = await getPublisherProfileInternal()
  if (!profile) return new Map()
  const rows = await db
    .select({ offerId: affiliateOffer.offerId, custom: affiliateOffer.customCommission })
    .from(affiliateOffer)
    .where(and(eq(affiliateOffer.affiliateId, profile.id), sql`${affiliateOffer.customCommission} is not null`))
  return new Map(rows.filter((r) => r.custom !== null).map((r) => [r.offerId, r.custom as string]))
}

// Helper: the publisher's payout for the offer and for each milestone, from
// the same function that credits their conversions (lib/payout-rules). So the
// payout shown is exactly the payout in their balance and their postback.
function applyOfferCut<
  T extends { payoutAmount: string; publisherCutPercent?: string | null; conversionEvents?: unknown },
>(o: T, defaultCut: number, customCommission?: string | null): T {
  const ctx = { defaultCut, customCommission: customCommission ?? null }
  const events = Array.isArray(o.conversionEvents)
    ? (o.conversionEvents as Array<{ id?: string; action?: string; payout?: number }>).map((e) => ({
        ...e,
        payout: publisherPayout(Number(e.payout || 0), o, ctx),
      }))
    : o.conversionEvents
  return {
    ...o,
    payoutAmount: money4(publisherPayout(Number(o.payoutAmount || 0), o, ctx)),
    conversionEvents: events,
  }
}

// ==================== OFFER REQUESTS ====================

export async function applyForOffer(offerId: number, message?: string) {
  const profile = await getPublisherProfileInternal()
  if (!profile) throw new Error('You must register as a publisher first')
  if (profile.status !== 'active') throw new Error('Your publisher account is not active yet')
  
  // Get offer details to check if it requires approval
  const [offerData] = await db
    .select()
    .from(offer)
    .where(and(eq(offer.id, offerId), eq(offer.status, 'active'), isLiveOffer))
  
  if (!offerData) throw new Error('Offer not found or not available')
  
  // Check if already applied
  const [existing] = await db
    .select()
    .from(offerRequest)
    .where(and(
      eq(offerRequest.affiliateId, profile.id),
      eq(offerRequest.offerId, offerId)
    ))
  
  if (existing) {
    throw new Error('You have already applied for this offer')
  }
  
  // Check if already assigned
  const [assigned] = await db
    .select()
    .from(affiliateOffer)
    .where(and(
      eq(affiliateOffer.affiliateId, profile.id),
      eq(affiliateOffer.offerId, offerId)
    ))
  
  if (assigned) {
    throw new Error('You already have access to this offer')
  }
  
  // If offer is public (doesn't require approval), auto-approve and create tracking link
  if (!offerData.requiresApproval) {
    const trackingLink = `${getAppBaseUrl()}/api/track/click?aff_id=${profile.id}&offer_id=${offerId}`
    
    await db.insert(affiliateOffer).values({
      userId: offerData.userId,
      affiliateId: profile.id,
      offerId,
      trackingLink,
      status: 'active',
    })
    
    revalidatePath('/publisher/offers')
    revalidatePath('/publisher/my-offers')
    return { autoApproved: true, trackingLink }
  }
  
  // Otherwise, create a pending request for admin approval
  const [result] = await db
    .insert(offerRequest)
    .values({
      affiliateId: profile.id,
      offerId,
      message,
      status: 'pending',
    })
    .returning()
  
  revalidatePath('/publisher/offers')
  return { autoApproved: false, request: result }
}

// Get tracking link directly - no approval required
export async function getTrackingLink(offerId: number) {
  const profile = await getPublisherProfileInternal()
  if (!profile) throw new Error('You must register as a publisher first')
  if (profile.status !== 'active') throw new Error('Your publisher account is not active yet')
  
  // Get offer details
  const [offerData] = await db
    .select()
    .from(offer)
    .where(and(eq(offer.id, offerId), eq(offer.status, 'active'), isLiveOffer))
  
  if (!offerData) throw new Error('Offer not found or not available')
  
  // Check if already has tracking link
  const [existing] = await db
    .select()
    .from(affiliateOffer)
    .where(and(
      eq(affiliateOffer.affiliateId, profile.id),
      eq(affiliateOffer.offerId, offerId)
    ))
  
  if (existing) {
    return { trackingLink: existing.trackingLink }
  }
  
  // The publisher ID in links is the account number.
  const affId = String(profile.id)
  const trackingLink = `${getAppBaseUrl()}/api/track/click?aff_id=${affId}&offer_id=${offerId}`
  
  await db.insert(affiliateOffer).values({
    userId: offerData.userId,
    affiliateId: profile.id,
    offerId,
    trackingLink,
    status: 'active',
  })
  
  revalidatePath('/publisher/offers')
  revalidatePath('/publisher')
  return { trackingLink }
}

export async function getMyOfferRequests() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  
  return db
    .select({
      id: offerRequest.id,
      offerId: offerRequest.offerId,
      offerName: offer.name,
      offerCategory: offer.category,
      payoutAmount: offer.payoutAmount,
      payoutType: offer.payoutType,
      status: offerRequest.status,
      message: offerRequest.message,
      adminNotes: offerRequest.adminNotes,
      createdAt: offerRequest.createdAt,
      reviewedAt: offerRequest.reviewedAt,
    })
    .from(offerRequest)
    .innerJoin(offer, eq(offerRequest.offerId, offer.id))
    .where(eq(offerRequest.affiliateId, profile.id))
    .orderBy(desc(offerRequest.createdAt))
}

// ==================== MY APPROVED OFFERS ====================

export async function getMyOffers() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  
  const defaultCut = await getDefaultPublisherCutPercent()
  const rows = await db
    .select({
      id: affiliateOffer.id,
      offerId: affiliateOffer.offerId,
      offerName: offer.name,
      offerCategory: offer.category,
      payoutAmount: offer.payoutAmount,
      publisherCutPercent: offer.publisherCutPercent,
      payoutType: offer.payoutType,
      trackingLink: affiliateOffer.trackingLink,
      customCommission: affiliateOffer.customCommission,
      status: affiliateOffer.status,
      createdAt: affiliateOffer.createdAt,
    })
    .from(affiliateOffer)
    .innerJoin(offer, eq(affiliateOffer.offerId, offer.id))
    .where(eq(affiliateOffer.affiliateId, profile.id))
    .orderBy(desc(affiliateOffer.createdAt))

  // The publisher's own payout (custom commission, else the cut): what they are paid.
  return rows.map((r) => ({
    ...r,
    payoutAmount: money4(publisherPayout(Number(r.payoutAmount || 0), r, { defaultCut, customCommission: r.customCommission })),
  }))
}

// ==================== PUBLISHER STATS ====================

export async function getPublisherStats() {
  const profile = await getPublisherProfileInternal()
  if (!profile) {
    return {
      totalClicks: 0,
      totalConversions: 0,
      totalEarnings: 0,
      balance: 0,
      pendingBalance: 0,
      approvedBalance: 0,
      pendingPayouts: 0,
    }
  }
  
  // Real numbers from the publisher's conversions and clicks (rejected and
  // test-postback rows excluded) — the same figures /api/publisher/stats
  // returns, so the dashboard no longer jumps when live updates arrive.
  const [[payoutStats], metrics] = await Promise.all([
    db
      .select({
        pending: sql<number>`coalesce(sum(amount::numeric) filter (where status = 'pending'), 0)`,
      })
      .from(payout)
      .where(eq(payout.affiliateId, profile.id)),
    getPublisherMetrics(profile.id),
  ])

  return {
    totalClicks: metrics.totalClicks,
    totalConversions: metrics.totalConversions,
    totalEarnings: metrics.totalEarnings,
    todayEarnings: metrics.earnings.today,
    yesterdayEarnings: metrics.earnings.yesterday,
    metrics,
    balance: parseFloat(profile.balance?.toString() || '0'),
    pendingBalance: parseFloat(profile.pendingBalance?.toString() || '0'),
    approvedBalance: parseFloat(profile.approvedBalance?.toString() || '0'),
    pendingPayouts: payoutStats?.pending || 0,
  }
}

export async function getPublisherProfile() {
  const session = await getSession()
  const [profile] = await db
    .select()
    .from(affiliate)
    .where(eq(affiliate.email, session.user.email))
  return profile
}

export async function getPublisherClicks(limit: number = 10) {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  
  return db
    .select({
      id: click.id,
      clickId: click.clickId,
      ipAddress: click.ipAddress,
      country: click.country,
      device: click.device,
      browser: click.browser,
      createdAt: click.createdAt,
      offerName: offer.name,
      offerPayout: offer.payoutAmount,
    })
    .from(click)
    .innerJoin(offer, eq(click.offerId, offer.id))
    .where(eq(click.affiliateId, profile.id))
    .orderBy(desc(click.createdAt))
    .limit(limit)
}

export async function getPublisherConversions(limit: number = 10) {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  
  return db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      transactionId: conversion.transactionId,
      status: conversion.status,
      payout: conversion.payout,
      ipAddress: conversion.ipAddress,
      country: sql<string>`COALESCE(${conversion.country}, 'US')`,
      createdAt: conversion.createdAt,
      offerName: sql<string>`COALESCE(${offer.name}, ${conversion.offerName}, 'Unknown')`,
      offerImage: offer.image,
      sub1: conversion.sub1,
      sub2: conversion.sub2,
    })
    .from(conversion)
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .where(eq(conversion.affiliateId, profile.id))
    .orderBy(desc(conversion.createdAt))
    .limit(limit)
}

export interface PublisherConversionFilters {
  ipAddress?: string
  country?: string
  transactionId?: string
  clickId?: string
  externalOfferId?: string
  postbackStatus?: string
  offerId?: string
  offerName?: string
  sub1?: string
  sub2?: string
  sub3?: string
  status?: string
  startDate?: string
  endDate?: string
}

export async function searchPublisherConversions(
  filters: PublisherConversionFilters = {},
  limit: number = 200,
) {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []

  // Always scope to the logged-in affiliate — never allow cross-affiliate access.
  const conditions = [eq(conversion.affiliateId, profile.id)]

  if (filters.ipAddress?.trim()) {
  conditions.push(ilike(conversion.ipAddress, `%${filters.ipAddress.trim()}%`))
  }
  if (filters.country?.trim()) {
  conditions.push(eq(conversion.country, filters.country.trim()))
  }
  if (filters.transactionId?.trim()) {
  conditions.push(ilike(conversion.transactionId, `%${filters.transactionId.trim()}%`))
  }
  if (filters.clickId?.trim()) {
  conditions.push(ilike(conversion.clickId, `%${filters.clickId.trim()}%`))
  }
  if (filters.externalOfferId?.trim()) {
  conditions.push(ilike(conversion.externalOfferId, `%${filters.externalOfferId.trim()}%`))
  }
  if (filters.postbackStatus?.trim()) {
  conditions.push(eq(conversion.postbackStatus, filters.postbackStatus.trim()))
  }
  if (filters.offerId?.trim()) {
    const offerIdNum = parseInt(filters.offerId.trim(), 10)
    if (!isNaN(offerIdNum)) {
      conditions.push(eq(conversion.offerId, offerIdNum))
    }
  }
  if (filters.offerName?.trim()) {
    conditions.push(
      sql`COALESCE(${offer.name}, ${conversion.offerName}) ILIKE ${`%${filters.offerName.trim()}%`}`
    )
  }
  if (filters.sub1?.trim()) {
    conditions.push(ilike(conversion.sub1, `%${filters.sub1.trim()}%`))
  }
  if (filters.sub2?.trim()) {
    conditions.push(ilike(conversion.sub2, `%${filters.sub2.trim()}%`))
  }
  // sub3 would need to be added to the conversion schema if not already present.
  // For now, we search sub1/sub2 which typically carry campaign data.
  if (filters.status?.trim()) {
    conditions.push(eq(conversion.status, filters.status.trim()))
  }
  if (filters.startDate?.trim()) {
    conditions.push(gte(conversion.createdAt, new Date(filters.startDate)))
  }
  if (filters.endDate?.trim()) {
    const end = new Date(filters.endDate)
    end.setHours(23, 59, 59, 999)
    conditions.push(lte(conversion.createdAt, end))
  }

  // LEFT join: many network postbacks arrive without a resolvable internal
  // offer (offerId 0 when the external offer id wasn't matched). An inner join
  // would silently drop every such row and leave the page empty. We fall back
  // to the offer name captured on the conversion itself, then to "Unknown".
  return db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      transactionId: conversion.transactionId,
      status: conversion.status,
      payout: conversion.payout,
      ipAddress: conversion.ipAddress,
      country: sql<string>`COALESCE(${conversion.country}, 'US')`,
      createdAt: conversion.createdAt,
      offerId: conversion.offerId,
      offerName: sql<string>`COALESCE(${offer.name}, ${conversion.offerName}, 'Unknown')`,
      offerImage: offer.image,
      sub1: conversion.sub1,
      sub2: conversion.sub2,
      postbackStatus: conversion.postbackStatus,
      postbackUrl: conversion.postbackUrl,
      postbackResponse: conversion.postbackResponse,
      postbackSentAt: conversion.postbackSentAt,
    })
    .from(conversion)
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .where(and(...conditions))
    .orderBy(desc(conversion.createdAt))
    .limit(limit)
}

export async function getPublisherPayouts() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  
  return db
    .select()
    .from(payout)
    .where(eq(payout.affiliateId, profile.id))
    .orderBy(desc(payout.createdAt))
}

export async function requestPayout(amount: number): Promise<{ success: true; payoutId: number } | { success: false; error: string }> {
  const profile = await getPublisherProfileInternal()
  if (!profile) return { success: false, error: 'Publisher profile not found' }
  if (profile.status !== 'active') return { success: false, error: 'Your account is not active' }

  const value = Math.round(Number(amount) * 100) / 100
  if (!Number.isFinite(value) || value < 50) return { success: false, error: 'The minimum payout is $50' }
  if (!profile.payoutMethod || !profile.payoutDetails) {
    return { success: false, error: 'Add a payout method before requesting a payout' }
  }

  try {
    // Take the money out of the withdrawable balance only if it is still there,
    // so two quick taps can never request the same money twice.
    const created = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(affiliate)
        .set({ balance: sql`${affiliate.balance} - ${value}`, updatedAt: new Date() })
        .where(and(eq(affiliate.id, profile.id), sql`${affiliate.balance} >= ${value}`))
        .returning({ id: affiliate.id })
      if (!updated) return null
      const [row] = await tx
        .insert(payout)
        .values({
          userId: profile.userId,
          affiliateId: profile.id,
          amount: value.toFixed(2),
          method: profile.payoutMethod || 'paypal',
          status: 'pending',
          // where the money should go, captured at request time (plain text, like older rows)
          payoutDetails: profile.payoutDetails,
        })
        .returning({ id: payout.id })
      return row
    })
    if (!created) return { success: false, error: "You don't have that much available to withdraw" }

    try {
      await sendPayoutRequestedEmail(profile.email, profile.name, `$${value.toFixed(2)}`)
    } catch (emailError) {
      console.error('Failed to send payout request email:', emailError)
    }

    revalidatePath('/publisher/payments')
    revalidatePath('/publisher')
    return { success: true, payoutId: created.id }
  } catch (error) {
    console.error('Payout request failed:', error)
    return { success: false, error: 'Something went wrong. Please try again.' }
  }
}

const PAYOUT_METHOD_TYPES = ['paypal', 'bank', 'crypto'] as const

export async function updatePaymentMethod(data: {
  payoutMethod: string
  payoutDetails: string
}): Promise<{ success: true } | { success: false; error: string }> {
  const profile = await getPublisherProfileInternal()
  if (!profile) return { success: false, error: 'Publisher profile not found' }

  const method = String(data.payoutMethod || '').toLowerCase()
  const details = String(data.payoutDetails || '').trim()
  if (!PAYOUT_METHOD_TYPES.includes(method as (typeof PAYOUT_METHOD_TYPES)[number])) {
    return { success: false, error: 'Choose PayPal, bank account or crypto' }
  }
  if (details.length < 4 || details.length > 300) {
    return { success: false, error: 'Enter your payout details' }
  }
  if (method === 'paypal' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details)) {
    return { success: false, error: 'Enter a valid PayPal email address' }
  }

  await db
    .update(affiliate)
    .set({ payoutMethod: method, payoutDetails: details, updatedAt: new Date() })
    .where(eq(affiliate.id, profile.id))

  revalidatePath('/publisher/payments')
  return { success: true }
}

export async function updatePublisherProfile(data: {
  name?: string
  company?: string
  website?: string
  phone?: string
  addressLine1?: string
  addressLine2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  taxId?: string
  payoutMethod?: string
  payoutDetails?: string
  postbackUrl?: string
}) {
  const profile = await getPublisherProfileInternal()
  if (!profile) throw new Error('Publisher profile not found')

  await db
    .update(affiliate)
    .set({
      name: data.name?.trim() || profile.name,
      company: data.company ?? null,
      website: data.website ?? null,
      phone: data.phone ?? null,
      addressLine1: data.addressLine1 ?? null,
      addressLine2: data.addressLine2 ?? null,
      city: data.city ?? null,
      state: data.state ?? null,
      postalCode: data.postalCode ?? null,
      country: data.country ?? null,
      taxId: data.taxId ?? null,
      payoutMethod: data.payoutMethod ?? profile.payoutMethod,
      payoutDetails: data.payoutDetails ?? profile.payoutDetails,
      postbackUrl: data.postbackUrl !== undefined ? data.postbackUrl.trim() || null : profile.postbackUrl,
      updatedAt: new Date(),
    })
    .where(eq(affiliate.id, profile.id))

  revalidatePath('/publisher/profile')
  revalidatePath('/publisher')
  return { success: true }
}

// Dedicated action so the publisher can update just their postback URL.
export async function updatePublisherPostbackUrl(postbackUrl: string) {
  const profile = await getPublisherProfileInternal()
  if (!profile) throw new Error('Publisher profile not found')

  const trimmed = postbackUrl.trim()
  if (trimmed && !/^https?:\/\//i.test(trimmed)) {
    throw new Error('Postback URL must start with http:// or https://')
  }

  await db
    .update(affiliate)
    .set({ postbackUrl: trimmed || null, updatedAt: new Date() })
    .where(eq(affiliate.id, profile.id))

  revalidatePath('/publisher/profile')
  return { success: true }
}

export async function getPublisherOfferwallStats() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return null
  
  // Get publisher's offerwall
  const [wall] = await db
    .select()
    .from(offerwall)
    .where(eq(offerwall.affiliateId, profile.id))
    .limit(1)
  
  if (!wall) return null
  
  // Get recent offerwall clicks/conversions
  const recentActivity = await db
    .select({
      id: offerwallClick.id,
      clickId: offerwallClick.clickId,
      externalUserId: offerwallClick.externalUserId,
      ipAddress: offerwallClick.ipAddress,
      status: offerwallClick.status,
      pointsAwarded: offerwallClick.pointsAwarded,
      createdAt: offerwallClick.createdAt,
      convertedAt: offerwallClick.convertedAt,
      offerName: offer.name,
      offerPayout: offer.payoutAmount,
    })
    .from(offerwallClick)
    .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
    .where(eq(offerwallClick.offerwallId, wall.id))
    .orderBy(desc(offerwallClick.createdAt))
    .limit(20)
  
  return {
    totalImpressions: wall.totalImpressions,
    totalClicks: wall.totalClicks,
    totalConversions: wall.totalConversions,
    recentActivity,
  }
}

/**
 * Test the publisher's postback webhook with sample data.
 * Fires a test postback to their configured URL with all macros populated.
 */
export async function testPublisherPostback() {
  const profile = await getPublisherProfileInternal()
  if (!profile) {
    return { success: false, error: 'Not authenticated' }
  }

  const postbackUrl = profile.postbackUrl?.trim()
  if (!postbackUrl) {
    return { success: false, error: 'No postback URL configured in your profile' }
  }

  // Sends a labelled sample postback; nothing is written to the conversions table.
  const delivery = await sendTestPublisherPostback(profile)
  return {
    success: delivery.status === 'sent',
    status: delivery.status,
    response: delivery.response,
    url: delivery.url,
    message: delivery.status === 'sent' ? 'Postback test successful!' : delivery.response,
  }
}

/**
 * Get top offers for the publisher dashboard with images and payouts.
 * Shows personal top performers and network-wide top offers.
 */
export async function getPublisherTopOffersWithImages() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return { personal: [], network: [] }

  // The publisher's top offers (by revenue), the network's, and the settings, side by side.
  const [defaultCut, personalOffers, networkOffers, customs] = await Promise.all([
    getDefaultPublisherCutPercent(),
    db
    .select({
      id: offer.id,
      name: offer.name,
      image: offer.image,
      payoutAmount: offer.payoutAmount,
      publisherCutPercent: offer.publisherCutPercent,
      payoutType: offer.payoutType,
      totalClicks: offer.totalClicks,
      totalConversions: offer.totalConversions,
      totalRevenue: offer.totalRevenue,
    })
    .from(offer)
    .where(
      and(
        eq(offer.userId, profile.userId),
        eq(offer.status, 'active'),
        isLiveOffer,
      )
    )
    .orderBy(desc(offer.totalRevenue))
    .limit(5),
    // Network top offers (by clicks/popularity)
    db
    .select({
      id: offer.id,
      name: offer.name,
      image: offer.image,
      payoutAmount: offer.payoutAmount,
      publisherCutPercent: offer.publisherCutPercent,
      payoutType: offer.payoutType,
      totalClicks: offer.totalClicks,
      totalConversions: offer.totalConversions,
      totalRevenue: offer.totalRevenue,
    })
    .from(offer)
    .where(and(eq(offer.status, 'active'), isLiveOffer))
    .orderBy(desc(offer.totalClicks))
    .limit(5),
    myCustomCommissions(),
  ])

  // Publishers see their own payout: the same number they are paid.
  const mine = (o: { id: number; payoutAmount: string; publisherCutPercent: string | null }) =>
    publisherPayout(Number(o.payoutAmount || 0), o, { defaultCut, customCommission: customs.get(o.id) })
  return {
    personal: personalOffers.map(o => ({
      ...o,
      payoutAmount: mine(o),
      totalRevenue: parseFloat(o.totalRevenue.toString()),
    })),
    network: networkOffers.map(o => ({
      ...o,
      payoutAmount: mine(o),
      totalRevenue: parseFloat(o.totalRevenue.toString()),
    })),
  }
}
