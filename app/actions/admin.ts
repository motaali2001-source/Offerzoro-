'use server'

import { auth } from '@/lib/auth'
import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { affiliate, offer, offerRequest, affiliateOffer, conversion, chargeback, user } from '@/lib/db/schema'
import { and, desc, eq, sql, ilike, gte, lte, inArray } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getPayoutCutPercent, setPayoutCutPercent, getDefaultPublisherCutPercent, setDefaultPublisherCutPercent, getInboundPostbackToken, regenerateInboundPostbackToken } from '@/lib/settings'
import { getConversionApprovalMode, setConversionApprovalMode, type ConversionApprovalMode } from '@/lib/app-settings'
import {
  approveConversion as approveConversionSafely,
  rejectConversion as rejectConversionSafely,
} from '@/app/actions/admin-conversions'

async function getUserId() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

async function requireAdmin() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  if (u?.role !== 'admin') throw new Error('Unauthorized')
  return session.user.id
}

// ==================== PLATFORM SETTINGS (PAYOUT CUT) ====================

export async function getPlatformPayoutCut() {
  return getPayoutCutPercent()
}

// Default publisher cut applied to offers with no per-offer cut set.
export async function getPlatformDefaultCut() {
  return getDefaultPublisherCutPercent()
}

export async function updatePlatformDefaultCut(percent: number) {
  await requireAdmin()
  if (Number.isNaN(percent) || percent < 0 || percent > 100) {
    throw new Error('Default cut must be between 0 and 100')
  }
  await setDefaultPublisherCutPercent(percent)
  // Refresh publisher-facing pages so payouts on default-cut offers update.
  revalidatePath('/publisher')
  revalidatePath('/publisher/offers')
  revalidatePath('/publisher/my-offers')
  revalidatePath('/dashboard/settings')
  return { success: true, defaultPublisherCutPercent: percent }
}

// What happens when a network confirms a conversion: approved and postback
// fired instantly ("auto"), or held for review ("manual").
export async function getConversionApproval(): Promise<ConversionApprovalMode> {
  await requireAdmin()
  return getConversionApprovalMode()
}

export async function updateConversionApproval(mode: ConversionApprovalMode) {
  await requireAdmin()
  if (mode !== 'auto' && mode !== 'manual') throw new Error('Unknown approval mode')
  await setConversionApprovalMode(mode)
  revalidatePath('/dashboard/settings')
  revalidatePath('/dashboard/offerwalls')
  return { success: true, mode }
}

// ==================== GLOBAL INBOUND POSTBACK URL ====================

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

// Returns the single global postback URL the admin hands to every advertiser.
export async function getGlobalPostbackUrl() {
  await requireAdmin()
  const token = await getInboundPostbackToken()
  const base = getAppBaseUrl()
  const url = `${base}/api/postback?token=${token}&click_id={sub1}&payout={payout}&txid={transaction_id}&status={status}`
  return { url, token }
}

// Rotate the global token (invalidates the previous URL).
export async function rotateGlobalPostbackToken() {
  await requireAdmin()
  const token = await regenerateInboundPostbackToken()
  revalidatePath('/dashboard/settings')
  const base = getAppBaseUrl()
  return {
    url: `${base}/api/postback?token=${token}&click_id={sub1}&payout={payout}&txid={transaction_id}&status={status}`,
    token,
  }
}

export async function updatePlatformPayoutCut(percent: number) {
  await requireAdmin()
  if (Number.isNaN(percent) || percent < 0 || percent > 100) {
    throw new Error('Payout cut must be between 0 and 100')
  }
  await setPayoutCutPercent(percent)
  // Refresh publisher-facing pages so new payouts display immediately
  revalidatePath('/publisher')
  revalidatePath('/publisher/offers')
  revalidatePath('/publisher/my-offers')
  revalidatePath('/dashboard/settings')
  return { success: true, payoutCutPercent: percent }
}

function generateTrackingLink(offerId: number, affiliateId: number): string {
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    'https://offerzoro.com'
  ).replace(/\/+$/, '')
  return `${base}/api/track/click?aff_id=${affiliateId}&offer_id=${offerId}`
}

// ==================== OFFER REQUESTS MANAGEMENT ====================

export async function getPendingOfferRequests() {
  const userId = await getUserId()
  
  return db
    .select({
      id: offerRequest.id,
      affiliateId: offerRequest.affiliateId,
      affiliateName: affiliate.name,
      affiliateEmail: affiliate.email,
      affiliateWebsite: affiliate.website,
      offerId: offerRequest.offerId,
      offerName: offer.name,
      message: offerRequest.message,
      status: offerRequest.status,
      createdAt: offerRequest.createdAt,
    })
    .from(offerRequest)
    .innerJoin(affiliate, eq(offerRequest.affiliateId, affiliate.id))
    .innerJoin(offer, eq(offerRequest.offerId, offer.id))
    .where(and(
      eq(offer.userId, userId),
      eq(offerRequest.status, 'pending')
    ))
    .orderBy(desc(offerRequest.createdAt))
}

export async function getAllOfferRequests() {
  const userId = await getUserId()
  
  return db
    .select({
      id: offerRequest.id,
      affiliateId: offerRequest.affiliateId,
      affiliateName: affiliate.name,
      affiliateEmail: affiliate.email,
      offerId: offerRequest.offerId,
      offerName: offer.name,
      message: offerRequest.message,
      adminNotes: offerRequest.adminNotes,
      status: offerRequest.status,
      createdAt: offerRequest.createdAt,
      reviewedAt: offerRequest.reviewedAt,
    })
    .from(offerRequest)
    .innerJoin(affiliate, eq(offerRequest.affiliateId, affiliate.id))
    .innerJoin(offer, eq(offerRequest.offerId, offer.id))
    .where(eq(offer.userId, userId))
    .orderBy(desc(offerRequest.createdAt))
}

export async function approveOfferRequest(requestId: number, customCommission?: number, adminNotes?: string) {
  const userId = await getUserId()
  
  // Get the request
  const [request] = await db
    .select({
      id: offerRequest.id,
      affiliateId: offerRequest.affiliateId,
      offerId: offerRequest.offerId,
      offerUserId: offer.userId,
    })
    .from(offerRequest)
    .innerJoin(offer, eq(offerRequest.offerId, offer.id))
    .where(eq(offerRequest.id, requestId))
  
  if (!request || request.offerUserId !== userId) {
    throw new Error('Request not found')
  }
  
  // Update request status
  await db
    .update(offerRequest)
    .set({
      status: 'approved',
      adminNotes,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(offerRequest.id, requestId))
  
  // Create affiliate-offer assignment with tracking link
  const trackingLink = generateTrackingLink(request.offerId, request.affiliateId)
  
  await db
    .insert(affiliateOffer)
    .values({
      userId,
      affiliateId: request.affiliateId,
      offerId: request.offerId,
      customCommission: customCommission?.toString(),
      trackingLink,
      status: 'active',
    })
  
  revalidatePath('/dashboard/requests')
  revalidatePath('/dashboard/offers')
  return { success: true }
}

export async function rejectOfferRequest(requestId: number, adminNotes?: string) {
  const userId = await getUserId()
  
  // Verify ownership
  const [request] = await db
    .select({
      id: offerRequest.id,
      offerUserId: offer.userId,
    })
    .from(offerRequest)
    .innerJoin(offer, eq(offerRequest.offerId, offer.id))
    .where(eq(offerRequest.id, requestId))
  
  if (!request || request.offerUserId !== userId) {
    throw new Error('Request not found')
  }
  
  await db
    .update(offerRequest)
    .set({
      status: 'rejected',
      adminNotes,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(offerRequest.id, requestId))
  
  revalidatePath('/dashboard/requests')
  return { success: true }
}

// ==================== CHARGEBACK MANAGEMENT ====================

export async function getChargebacks() {
  const userId = await getUserId()
  
  return db
    .select({
      id: chargeback.id,
      conversionId: chargeback.conversionId,
      affiliateId: chargeback.affiliateId,
      affiliateName: affiliate.name,
      offerId: chargeback.offerId,
      offerName: offer.name,
      amount: chargeback.amount,
      reason: chargeback.reason,
      status: chargeback.status,
      processedAt: chargeback.processedAt,
      createdAt: chargeback.createdAt,
    })
    .from(chargeback)
    .innerJoin(affiliate, eq(chargeback.affiliateId, affiliate.id))
    .innerJoin(offer, eq(chargeback.offerId, offer.id))
    .where(eq(chargeback.userId, userId))
    .orderBy(desc(chargeback.createdAt))
}

export async function createChargeback(data: {
  conversionId: number
  reason?: string
}) {
  const userId = await getUserId()
  
  // Get the conversion
  const [conv] = await db
    .select()
    .from(conversion)
    .where(and(
      eq(conversion.id, data.conversionId),
      eq(conversion.userId, userId)
    ))
  
  if (!conv) {
    throw new Error('Conversion not found')
  }
  
  const payoutAmount = parseFloat(conv.payout?.toString() || '0')
  
  // Create chargeback record
  const [result] = await db
    .insert(chargeback)
    .values({
      userId,
      conversionId: data.conversionId,
      affiliateId: conv.affiliateId,
      offerId: conv.offerId,
      amount: payoutAmount.toString(),
      reason: data.reason,
      status: 'pending',
    })
    .returning()
  
  // Update conversion status
  await db
    .update(conversion)
    .set({ status: 'chargeback', updatedAt: new Date() })
    .where(eq(conversion.id, data.conversionId))
  
  revalidatePath('/dashboard/chargebacks')
  revalidatePath('/dashboard/tracking')
  return result
}

export interface BulkChargebackFilters {
  offerId?: string
  affiliateId?: string
  affiliateEmail?: string
  startDate?: string
  endDate?: string
}

// Preview which conversions match the filters before charging them back.
export async function previewBulkChargeback(filters: BulkChargebackFilters = {}) {
  const userId = await getUserId()

  const conditions = [
    eq(conversion.userId, userId),
    eq(conversion.status, 'approved'),
  ]

  if (filters.offerId?.trim()) {
    const offerIdNum = parseInt(filters.offerId.trim(), 10)
    if (!isNaN(offerIdNum)) conditions.push(eq(conversion.offerId, offerIdNum))
  }
  if (filters.affiliateId?.trim()) {
    const raw = filters.affiliateId.trim()
    const affIdNum = parseInt(raw, 10)
    if (!isNaN(affIdNum) && String(affIdNum) === raw) {
      conditions.push(eq(conversion.affiliateId, affIdNum))
    } else {
      conditions.push(ilike(affiliate.visibleAffId, `%${raw}%`))
    }
  }
  if (filters.affiliateEmail?.trim()) {
    conditions.push(ilike(affiliate.email, `%${filters.affiliateEmail.trim()}%`))
  }
  if (filters.startDate?.trim()) {
    conditions.push(gte(conversion.createdAt, new Date(filters.startDate)))
  }
  if (filters.endDate?.trim()) {
    const end = new Date(filters.endDate)
    end.setHours(23, 59, 59, 999)
    conditions.push(lte(conversion.createdAt, end))
  }

  const matches = await db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      affiliateId: conversion.affiliateId,
      affiliateName: affiliate.name,
      affiliateAffId: affiliate.visibleAffId,
      affiliateEmail: affiliate.email,
      offerId: conversion.offerId,
      offerName: offer.name,
      payout: conversion.payout,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
    })
    .from(conversion)
    .innerJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .innerJoin(offer, eq(conversion.offerId, offer.id))
    .where(and(...conditions))
    .orderBy(desc(conversion.createdAt))
    .limit(1000)

  const totalAmount = matches.reduce(
    (sum, m) => sum + parseFloat(m.payout?.toString() || '0'),
    0,
  )

  return { matches, count: matches.length, totalAmount }
}

// Push (bulk) chargeback: charge back ALL approved conversions matching the filters.
export async function bulkPushChargeback(data: {
  filters: BulkChargebackFilters
  reason?: string
}) {
  await requireAdmin()
  const userId = await getUserId()

  // Require at least one filter so the admin can't accidentally charge back everything.
  const hasFilter = Boolean(
    data.filters.offerId?.trim() ||
      data.filters.affiliateId?.trim() ||
      data.filters.affiliateEmail?.trim() ||
      data.filters.startDate?.trim() ||
      data.filters.endDate?.trim(),
  )
  if (!hasFilter) {
    throw new Error('Please provide at least one filter before pushing a chargeback')
  }

  const { matches } = await previewBulkChargeback(data.filters)

  if (matches.length === 0) {
    return { count: 0, totalAmount: 0 }
  }

  let totalAmount = 0

  for (const conv of matches) {
    const payoutAmount = parseFloat(conv.payout?.toString() || '0')
    totalAmount += payoutAmount

    await db.insert(chargeback).values({
      userId,
      conversionId: conv.id,
      affiliateId: conv.affiliateId,
      offerId: conv.offerId,
      amount: payoutAmount.toString(),
      reason: data.reason,
      status: 'pending',
    })

    await db
      .update(conversion)
      .set({ status: 'chargeback', updatedAt: new Date() })
      .where(eq(conversion.id, conv.id))
  }

  revalidatePath('/dashboard/chargebacks')
  revalidatePath('/dashboard/tracking')
  revalidatePath('/dashboard/conversions')
  return { count: matches.length, totalAmount }
}

export async function processChargeback(chargebackId: number, action: 'approve' | 'reject') {
  const userId = await getUserId()
  
  const [cb] = await db
    .select()
    .from(chargeback)
    .where(and(
      eq(chargeback.id, chargebackId),
      eq(chargeback.userId, userId)
    ))
  
  if (!cb) {
    throw new Error('Chargeback not found')
  }
  
  if (action === 'approve') {
    const amount = parseFloat(cb.amount?.toString() || '0')
    
    // Deduct from affiliate balance and earnings
    await db
      .update(affiliate)
      .set({
        balance: sql`${affiliate.balance} - ${amount}`,
        totalEarnings: sql`${affiliate.totalEarnings} - ${amount}`,
        totalConversions: sql`${affiliate.totalConversions} - 1`,
      })
      .where(eq(affiliate.id, cb.affiliateId))
    
    // Update offer stats
    await db
      .update(offer)
      .set({
        totalConversions: sql`${offer.totalConversions} - 1`,
        totalRevenue: sql`${offer.totalRevenue} - ${amount}`,
      })
      .where(eq(offer.id, cb.offerId))
  } else {
    // Restore conversion status if rejected
    await db
      .update(conversion)
      .set({ status: 'approved', updatedAt: new Date() })
      .where(eq(conversion.id, cb.conversionId))
  }
  
  // Update chargeback status
  await db
    .update(chargeback)
    .set({
      status: action === 'approve' ? 'approved' : 'rejected',
      processedAt: new Date(),
    })
    .where(eq(chargeback.id, chargebackId))
  
  revalidatePath('/dashboard/chargebacks')
  revalidatePath('/dashboard/affiliates')
  return { success: true }
}

// ==================== PENDING PUBLISHERS ====================

export async function getPendingPublishers() {
  const userId = await getUserId()
  
  return db
    .select()
    .from(affiliate)
    .where(and(
      eq(affiliate.userId, userId),
      eq(affiliate.status, 'pending')
    ))
    .orderBy(desc(affiliate.createdAt))
}

export async function approvePublisher(affiliateId: number) {
  const userId = await getUserId()
  
  await db
    .update(affiliate)
    .set({ status: 'active', updatedAt: new Date() })
    .where(and(
      eq(affiliate.id, affiliateId),
      eq(affiliate.userId, userId)
    ))
  
  revalidatePath('/dashboard/affiliates')
  revalidatePath('/dashboard/requests')
  return { success: true }
}

export async function rejectPublisher(affiliateId: number) {
  const userId = await getUserId()
  
  await db
    .update(affiliate)
    .set({ status: 'rejected', updatedAt: new Date() })
    .where(and(
      eq(affiliate.id, affiliateId),
      eq(affiliate.userId, userId)
    ))
  
  revalidatePath('/dashboard/affiliates')
  revalidatePath('/dashboard/requests')
  return { success: true }
}

// ==================== CONVERSION APPROVAL MANAGEMENT ====================

export async function getPendingConversions() {
  await requireAdmin()
  return db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      affiliateId: conversion.affiliateId,
      affiliateName: affiliate.name,
      affiliateAffId: affiliate.visibleAffId,
      offerId: conversion.offerId,
      offerName: offer.name,
      revenue: conversion.revenue,
      payout: conversion.payout,
      status: conversion.status,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
    })
    .from(conversion)
    .innerJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .innerJoin(offer, eq(conversion.offerId, offer.id))
    .where(eq(conversion.status, 'pending'))
    .orderBy(desc(conversion.createdAt))
}

export async function getAllConversions(limit: number = 50) {
  await requireAdmin()
  return db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      affiliateId: conversion.affiliateId,
      affiliateName: affiliate.name,
      affiliateAffId: affiliate.visibleAffId,
      offerId: conversion.offerId,
      offerName: offer.name,
      offerNameRaw: conversion.offerName,
      externalOfferId: conversion.externalOfferId,
      sub1: conversion.sub1,
      sub2: conversion.sub2,
      externalUserId: conversion.externalUserId,
      revenue: conversion.revenue,
      payout: conversion.payout,
      status: conversion.status,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
    })
    .from(conversion)
    .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .orderBy(desc(conversion.createdAt))
    .limit(limit)
}

export interface ConversionSearchFilters {
  ipAddress?: string
  offerId?: string
  affiliateId?: string
  affiliateEmail?: string
  status?: string
  startDate?: string
  endDate?: string
}

export async function searchAdminConversions(
  filters: ConversionSearchFilters = {},
  limit: number = 200,
) {
  await requireAdmin()

  const conditions = []

  if (filters.ipAddress?.trim()) {
    conditions.push(ilike(conversion.ipAddress, `%${filters.ipAddress.trim()}%`))
  }
  if (filters.offerId?.trim()) {
    const offerIdNum = parseInt(filters.offerId.trim(), 10)
    if (!isNaN(offerIdNum)) {
      conditions.push(eq(conversion.offerId, offerIdNum))
    }
  }
  if (filters.affiliateId?.trim()) {
    // Match either the numeric affiliate id or the public visibleAffId (e.g. AFF-10001)
    const raw = filters.affiliateId.trim()
    const affIdNum = parseInt(raw, 10)
    if (!isNaN(affIdNum) && String(affIdNum) === raw) {
      conditions.push(eq(conversion.affiliateId, affIdNum))
    } else {
      conditions.push(ilike(affiliate.visibleAffId, `%${raw}%`))
    }
  }
  if (filters.affiliateEmail?.trim()) {
    conditions.push(ilike(affiliate.email, `%${filters.affiliateEmail.trim()}%`))
  }
  if (filters.status?.trim()) {
    conditions.push(eq(conversion.status, filters.status.trim()))
  }
  if (filters.startDate?.trim()) {
    conditions.push(gte(conversion.createdAt, new Date(filters.startDate)))
  }
  if (filters.endDate?.trim()) {
    // Include the entire end day
    const end = new Date(filters.endDate)
    end.setHours(23, 59, 59, 999)
    conditions.push(lte(conversion.createdAt, end))
  }

  const baseQuery = db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      affiliateId: conversion.affiliateId,
      affiliateName: affiliate.name,
      affiliateAffId: affiliate.visibleAffId,
      affiliateEmail: affiliate.email,
      offerId: conversion.offerId,
      offerName: offer.name,
      offerNameRaw: conversion.offerName,
      externalOfferId: conversion.externalOfferId,
      sub1: conversion.sub1,
      sub2: conversion.sub2,
      externalUserId: conversion.externalUserId,
      revenue: conversion.revenue,
      payout: conversion.payout,
      status: conversion.status,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
    })
    .from(conversion)
    .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .leftJoin(offer, eq(conversion.offerId, offer.id))
    .orderBy(desc(conversion.createdAt))
    .limit(limit)

  if (conditions.length > 0) {
    return baseQuery.where(and(...conditions))
  }
  return baseQuery
}

// Approve/reject used to exist twice (here and in admin-conversions.ts) with
// different behaviour. This copy had no admin check, credited balances outside
// a transaction (a double click could pay twice), counted the conversion a
// second time in affiliate/offer stats, and never sent the publisher postback.
// It now delegates to the single safe implementation and keeps this module's
// contract (throws on failure) for the admin conversion table.
export async function approveConversion(conversionId: number) {
  const result = await approveConversionSafely(conversionId)
  if ('error' in result) throw new Error(result.error)
  revalidatePath('/dashboard/conversions')
  return result
}

export async function rejectConversion(conversionId: number, reason?: string) {
  const result = await rejectConversionSafely(conversionId, reason)
  if ('error' in result) throw new Error(result.error)
  revalidatePath('/dashboard/conversions')
  return result
}

export async function bulkApproveConversions(conversionIds: number[]) {
  await requireAdmin()
  let count = 0
  for (const id of conversionIds) {
    const result = await approveConversionSafely(id)
    if (!('error' in result)) count++
  }
  revalidatePath('/dashboard/conversions')
  return { success: true, count }
}

export async function getAffiliateBalances() {
  await requireAdmin()
  return db
    .select({
      id: affiliate.id,
      visibleAffId: affiliate.visibleAffId,
      name: affiliate.name,
      email: affiliate.email,
      pendingBalance: affiliate.pendingBalance,
      approvedBalance: affiliate.approvedBalance,
      balance: affiliate.balance,
      totalEarnings: affiliate.totalEarnings,
      totalConversions: affiliate.totalConversions,
      status: affiliate.status,
    })
    .from(affiliate)
    .orderBy(desc(affiliate.totalEarnings))
}

// ==================== OFFER MANAGEMENT ====================

export async function getAllOffers(page = 1, limit = 50, filters?: { status?: string; category?: string; search?: string }) {
  await requireAdmin()
  const conditions = []
  
  if (filters?.status && filters.status !== 'all') {
    conditions.push(eq(offer.status, filters.status))
  }
  if (filters?.category && filters.category !== 'all') {
    conditions.push(eq(offer.category, filters.category))
  }
  if (filters?.search) {
    conditions.push(sql`${offer.name} ILIKE ${'%' + filters.search + '%'}`)
  }
  
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined
  const offset = (page - 1) * limit
  
  const offers = await db
    .select()
    .from(offer)
    .where(whereClause)
    .orderBy(desc(offer.createdAt))
    .limit(limit)
    .offset(offset)
  
  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(offer)
    .where(whereClause)
  
  const allOffers = await db.select().from(offer)
  const stats = {
    total: allOffers.length,
    active: allOffers.filter(o => o.status === 'active').length,
    paused: allOffers.filter(o => o.status === 'paused').length,
    external: allOffers.filter(o => o.externalSource).length,
    totalPayout: allOffers.reduce((sum, o) => sum + parseFloat(o.payoutAmount || '0'), 0),
  }
  
  return {
    offers,
    stats,
    pagination: {
      page,
      limit,
      total: Number(countResult?.count || 0),
      totalPages: Math.ceil(Number(countResult?.count || 0) / limit),
    }
  }
}

export async function createOffer(data: {
  name: string
  url: string
  description?: string
  image?: string
  category?: string
  payoutAmount: string
  countries?: string[]
}) {
  const userId = await requireAdmin()
  const [newOffer] = await db
    .insert(offer)
    .values({
      userId,
      name: data.name,
      url: data.url,
      description: data.description,
      image: data.image,
      category: data.category || 'Other',
      payoutAmount: data.payoutAmount,
      countries: data.countries,
      status: 'active',
    })
    .returning()
  
  revalidatePath('/dashboard/offers')
  return newOffer
}

export async function updateOfferStatus(offerId: number, status: string) {
  await requireAdmin()
  await db
    .update(offer)
    .set({ status, updatedAt: new Date() })
    .where(eq(offer.id, offerId))
  
  revalidatePath('/dashboard/offers')
  return { success: true }
}

export async function deleteOffer(offerId: number) {
  await requireAdmin()
  await db
    .delete(offer)
    .where(eq(offer.id, offerId))
  
  revalidatePath('/dashboard/offers')
  return { success: true }
}

export async function bulkUpdateOffers(offerIds: number[], action: 'activate' | 'pause' | 'delete') {
  await requireAdmin()
  if (offerIds.length === 0) return { success: true, count: 0 }
  if (action === 'delete') {
    // inArray binds each id; the old `IN (${ids.join(',')})` sent one string
    // like "1,2,3", which Postgres rejects for an integer column.
    await db.delete(offer).where(inArray(offer.id, offerIds))
  } else {
    const status = action === 'activate' ? 'active' : 'paused'
    for (const id of offerIds) {
      await db.update(offer).set({ status, updatedAt: new Date() }).where(eq(offer.id, id))
    }
  }
  
  revalidatePath('/dashboard/offers')
  return { success: true, count: offerIds.length }
}
