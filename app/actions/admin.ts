'use server'

import { logAudit } from "@/lib/ops/audit"
import { requirePermission } from "@/lib/ops/access"
import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { affiliate, offer, conversion, user } from '@/lib/db/schema'
import { and, desc, eq, ilike, gte, lte, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { getDefaultPublisherCutPercent, setDefaultPublisherCutPercent, regenerateInboundPostbackToken } from '@/lib/settings'
import { getConversionApprovalMode, setConversionApprovalMode, type ConversionApprovalMode } from '@/lib/app-settings'
import { approveConversion as approveConversionSafely, rejectConversion as rejectConversionSafely } from '@/app/actions/admin-conversions'

async function requireAdmin() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  if (u?.role !== 'admin') throw new Error('Unauthorized')
  return session.user.id
}

// ==================== PLATFORM SETTINGS (PAYOUT CUT) ====================

// Default publisher cut applied to offers with no per-offer cut set.
export async function getPlatformDefaultCut() {
  return getDefaultPublisherCutPercent()
}

export async function updatePlatformDefaultCut(percent: number) {
  const me = await requirePermission("settings.manage")
  await requireAdmin()
  if (Number.isNaN(percent) || percent < 0 || percent > 100) {
    throw new Error('Default cut must be between 0 and 100')
  }
  await setDefaultPublisherCutPercent(percent)
  await logAudit(me, "settings.margin", `Changed the default margin to ${percent}%`)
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
  const me = await requirePermission("settings.manage")
  await requireAdmin()
  if (mode !== 'auto' && mode !== 'manual') throw new Error('Unknown approval mode')
  await setConversionApprovalMode(mode)
  await logAudit(me, "settings.approval", mode === "manual" ? "Conversions now wait for review" : "Conversions are now approved instantly")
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

// Rotate the global token (invalidates the previous URL).
export async function rotateGlobalPostbackToken() {
  await requirePermission("offers.manage")
  await requireAdmin()
  const token = await regenerateInboundPostbackToken()
  revalidatePath('/dashboard/postbacks')
  const base = getAppBaseUrl()
  return {
    url: `${base}/api/postback?token=${token}&click_id={sub1}&payout={payout}&txid={transaction_id}&status={status}`,
    token,
  }
}

// Reversals are taken back automatically (lib/admin/reversals.ts) and listed
// under Conversions → Reversed.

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
      country: conversion.country,
      network: offer.externalSource,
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
  /** Two-letter country code. */
  country?: string
  /** Offer source: "adbreak", "torox", … or "direct". */
  network?: string
  /** Matches any of sub1–sub5. */
  subId?: string
  /** Our click ID, the network's transaction ID or the publisher's click ID. */
  clickId?: string
  minPayout?: string
}

export async function searchAdminConversions(
  filters: ConversionSearchFilters = {},
  limit: number = 500,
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
  if (filters.country?.trim() && /^[a-zA-Z]{2}$/.test(filters.country.trim())) {
    conditions.push(sql`upper(${conversion.country}) = ${filters.country.trim().toUpperCase()}`)
  }
  if (filters.network?.trim()) {
    const net = filters.network.trim().toLowerCase()
    conditions.push(sql`coalesce(nullif(lower(${offer.externalSource}), ''), 'direct') = ${net === "internal" ? "direct" : net}`)
  }
  if (filters.subId?.trim()) {
    const v = filters.subId.trim()
    conditions.push(sql`(${conversion.sub1} = ${v} or ${conversion.sub2} = ${v} or ${conversion.sub3} = ${v} or ${conversion.sub4} = ${v} or ${conversion.sub5} = ${v})`)
  }
  if (filters.clickId?.trim()) {
    const v = filters.clickId.trim()
    conditions.push(sql`(${conversion.clickId} = ${v} or ${conversion.transactionId} = ${v} or ${conversion.publisherClickId} = ${v} or ${conversion.id}::text = ${v})`)
  }
  if (filters.minPayout?.trim() && Number.isFinite(Number(filters.minPayout)) && Number(filters.minPayout) > 0) {
    conditions.push(sql`${conversion.payout}::numeric >= ${Number(filters.minPayout)}`)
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
      country: conversion.country,
      network: offer.externalSource,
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
  await requirePermission("conversions.review")
  const result = await approveConversionSafely(conversionId)
  if ('error' in result) throw new Error(result.error)
  revalidatePath('/dashboard/conversions')
  return result
}

export async function rejectConversion(conversionId: number, reason?: string) {
  await requirePermission("conversions.review")
  const result = await rejectConversionSafely(conversionId, reason)
  if ('error' in result) throw new Error(result.error)
  revalidatePath('/dashboard/conversions')
  return result
}

export async function bulkApproveConversions(conversionIds: number[]) {
  await requirePermission("conversions.review")
  await requireAdmin()
  let count = 0
  for (const id of conversionIds) {
    const result = await approveConversionSafely(id)
    if (!('error' in result)) count++
  }
  revalidatePath('/dashboard/conversions')
  return { success: true, count }
}
