'use server'

import { getRequestSession } from '@/lib/session'
import { publisherForSession } from '@/lib/panel/current'
import { isLiveOffer } from '@/lib/live-offers'
import { db } from '@/lib/db'
import { affiliate, offer, offerRequest, affiliateOffer, click, conversion, payout } from '@/lib/db/schema'
import { and, desc, eq, sql, ilike, gte, lte } from 'drizzle-orm'

import { cache } from 'react'
import { revalidatePath } from 'next/cache'
import { sendWelcomeEmail } from '@/lib/email'
import { getDefaultPublisherCutPercent } from '@/lib/settings'
import { money4, publisherPayout } from '@/lib/payout-rules'
import { sendTestPublisherPostback } from '@/lib/publisher-postback'
import { getPublisherMetrics } from '@/lib/metrics'
import { cookies } from 'next/headers'
import { attachReferral, REF_COOKIE } from '@/lib/programs/referrals'
import { isCountryCode } from '@/lib/countries'
import { TRAFFIC_SOURCES } from '@/lib/publisher/account-options'
import { ensureOpsSchema } from '@/lib/ops/schema'
import { postbackUrlProblem } from "@/lib/postback/url-guard"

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
  // Signed out still throws "Unauthorized", as callers expect.
  await getSession()
  return (await publisherForSession()) ?? undefined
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
  country?: string
  trafficSources?: string[]
  /** Telegram @username or WhatsApp number, so the team can reach them. */
  contact?: string
}) {
  const session = await getSession()
  const clean = (v: unknown, max = 120) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
  const name = clean(data.name, 80)
  if (name.length < 2) throw new Error('Please enter your name')
  const company = clean(data.company) || undefined
  let website = clean(data.website, 300) || undefined
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`
  if (website) {
    try {
      new URL(website)
    } catch {
      throw new Error("That website or app link doesn't look right")
    }
  }
  const country = isCountryCode(data.country) ? data.country!.toUpperCase() : undefined
  const allowedSources = new Set<string>(TRAFFIC_SOURCES.map((t) => t.key))
  const sources = [...new Set((data.trafficSources ?? []).filter((s) => allowedSources.has(s)))]
  const contact = clean(data.contact, 40).replace(/^https?:\/\/t\.me\//i, '@')
  let telegram: string | null = null
  let whatsapp: string | null = null
  if (contact) {
    if (/^\+?[0-9 ()-]{7,20}$/.test(contact)) whatsapp = contact
    else if (/^@?[A-Za-z0-9_]{4,32}$/.test(contact)) telegram = contact.startsWith('@') ? contact : `@${contact}`
    else throw new Error('Contact: use your Telegram @username or a WhatsApp number with the country code')
  }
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
      name,
      email: session.user.email,
      company,
      website,
      country,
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

  // Where their users come from and how to reach them (also editable in Profile).
  if (sources.length || telegram || whatsapp) {
    try {
      await ensureOpsSchema()
      await db.execute(sql`
        insert into "publisher_meta" ("affiliate_id", "contact_telegram", "contact_whatsapp", "traffic_sources", "updated_at")
        values (${newAffiliate.id}, ${telegram}, ${whatsapp}, ${sql.param(sources)}::text[], now())
        on conflict ("affiliate_id") do update set "contact_telegram" = excluded."contact_telegram",
          "contact_whatsapp" = excluded."contact_whatsapp", "traffic_sources" = excluded."traffic_sources", "updated_at" = now()
      `)
    } catch (error) {
      console.error('[publisher] could not save traffic sources:', error)
    }
  }

  // Signed up through a publisher's invite link: link them (best effort).
  try {
    const jar = await cookies()
    const code = jar.get(REF_COOKIE)?.value
    if (code) {
      // The cookie is cleared by finishOnboarding(): changing cookies here would
      // refresh the page straight into the panel and skip the welcome screen.
      await attachReferral(newAffiliate.id, session.user.id, code)
    }
  } catch (error) {
    console.error('[referrals] could not attach referral:', error)
  }
  
  // Send welcome email
  console.log('[v0] Attempting to send welcome email to:', session.user.email, 'name:', data.name)
  try {
    const emailResult = await sendWelcomeEmail(session.user.email, name)
    console.log('[v0] Email send result:', JSON.stringify(emailResult))
  } catch (emailError) {
    console.error('[v0] Failed to send welcome email:', emailError)
    // Don't throw - registration succeeded, email is secondary
  }
  
  // No revalidatePath here: the form shows a welcome screen first, then refreshes into the panel.
  return newAffiliate
}

/** After the welcome screen: forget the invite link and open the panel. */
export async function finishOnboarding() {
  const jar = await cookies()
  if (jar.get(REF_COOKIE)) jar.delete(REF_COOKIE)
  revalidatePath('/publisher')
}

// ==================== AVAILABLE OFFERS ====================

export async function getAvailableOffers() {
  // Get all active public offers that publishers can apply for
  const [defaultCut, offers, customs] = await Promise.all([
    getDefaultPublisherCutPercent(),
    db.select().from(offer).where(and(eq(offer.status, 'active'), isLiveOffer)).orderBy(desc(offer.createdAt)),
    myCustomCommissions(),
  ])

  // Show only the publisher's own payout: the same number they are paid.
  return offers.map((o) => applyOfferCut(o, defaultCut, customs.get(o.id)))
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
  const gross = Number(o.payoutAmount || 0)
  const net = publisherPayout(gross, o, ctx)
  // EPC is the network's earnings per click; publishers see their share of it.
  const epc = (o as { epc?: string | number | null }).epc
  const netEpc = epc === null || epc === undefined ? epc : money4(gross > 0 ? (Number(epc) || 0) * (net / gross) : 0)
  return {
    ...o,
    payoutAmount: money4(net),
    ...(epc !== undefined ? { epc: netEpc } : {}),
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

// ==================== MY APPROVED OFFERS ====================

export async function getMyOffers() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return []
  
  const [defaultCut, rows] = await Promise.all([getDefaultPublisherCutPercent(), db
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
    .orderBy(desc(affiliateOffer.createdAt))])

  // The publisher's own payout (custom commission, else your margin): what
  // they are paid. The margin itself and the gross never leave the server.
  return rows.map(({ publisherCutPercent, customCommission, payoutAmount, ...r }) => ({
    ...r,
    payoutAmount: money4(publisherPayout(Number(payoutAmount || 0), { payoutAmount, publisherCutPercent }, { defaultCut, customCommission })),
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
  // The same lookup the layout and the page's helpers share, so a page view
  // reads the publisher once instead of once per caller.
  return getPublisherProfileInternal()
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
  const problem = trimmed ? await postbackUrlProblem(trimmed) : null
  if (problem) throw new Error(problem)

  await db
    .update(affiliate)
    .set({ postbackUrl: trimmed || null, updatedAt: new Date() })
    .where(eq(affiliate.id, profile.id))

  revalidatePath('/publisher/profile')
  return { success: true }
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
  // Only what the panel shows: no margin, no network-wide revenue.
  const safe = (o: (typeof personalOffers)[number]) => ({
    id: o.id,
    name: o.name,
    image: o.image,
    payoutType: o.payoutType,
    totalClicks: o.totalClicks,
    payoutAmount: mine(o),
  })
  return {
    personal: personalOffers.map(safe),
    network: networkOffers.map(safe),
  }
}

/** The secret key that signs this publisher's postbacks ({signature}). */
export async function getMyPostbackSecret() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return { error: 'Not authenticated' as const }
  const { getPublisherSecret } = await import('@/lib/postback/signing')
  return { secret: await getPublisherSecret(profile.id) }
}

export async function regenerateMyPostbackSecret() {
  const profile = await getPublisherProfileInternal()
  if (!profile) return { error: 'Not authenticated' as const }
  const { regeneratePublisherSecret } = await import('@/lib/postback/signing')
  return { secret: await regeneratePublisherSecret(profile.id) }
}
