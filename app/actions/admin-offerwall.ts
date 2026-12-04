'use server'

import { auth } from '@/lib/auth'
import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { offerwall, affiliate, user } from '@/lib/db/schema'
import { desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import {
  getDefaultPointsPerDollar,
  setDefaultPointsPerDollar,
  getOfferwallApprovalMode,
  setOfferwallApprovalMode,
  type OfferwallApprovalMode,
} from '@/lib/settings'

async function requireAdmin() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  if (u?.role !== 'admin') throw new Error('Unauthorized')
  return session.user.id
}

// ==================== OFFERWALL LIST (ADMIN) ====================

// Returns every publisher's offerwall with owner info, newest first.
export async function getAllOfferwalls() {
  await requireAdmin()

  return db
    .select({
      id: offerwall.id,
      name: offerwall.name,
      isActive: offerwall.isActive,
      pointsPerDollar: offerwall.pointsPerDollar,
      currencyName: offerwall.currencyName,
      publisherCutPercent: offerwall.publisherCutPercent,
      primaryColor: offerwall.primaryColor,
      theme: offerwall.theme,
      totalConversions: offerwall.totalConversions,
      createdAt: offerwall.createdAt,
      affiliateId: offerwall.affiliateId,
      publisherName: affiliate.name,
      publisherAffId: affiliate.visibleAffId,
      publisherEmail: affiliate.email,
    })
    .from(offerwall)
    .leftJoin(affiliate, eq(offerwall.affiliateId, affiliate.id))
    .orderBy(desc(offerwall.createdAt))
}

// ==================== OFFERWALL UPDATE (ADMIN) ====================

// Update any offerwall's settings (no publisher scoping — admin override).
export async function adminUpdateOfferwall(
  id: number,
  data: {
    name?: string
    isActive?: boolean
    pointsPerDollar?: number
    currencyName?: string
    publisherCutPercent?: number
    primaryColor?: string
    theme?: string
  },
) {
  await requireAdmin()

  const { publisherCutPercent, currencyName, pointsPerDollar, ...rest } = data

  const [result] = await db
    .update(offerwall)
    .set({
      ...rest,
      ...(currencyName !== undefined
        ? { currencyName: currencyName.trim() || 'Points' }
        : {}),
      ...(pointsPerDollar !== undefined
        ? { pointsPerDollar: Math.max(1, Math.round(pointsPerDollar)) }
        : {}),
      ...(publisherCutPercent !== undefined
        ? { publisherCutPercent: Math.min(100, Math.max(0, publisherCutPercent)).toString() }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(offerwall.id, id))
    .returning()

  revalidatePath('/dashboard/offerwalls')
  revalidatePath('/publisher/offerwall')
  revalidatePath(`/publisher/offerwall/${id}`)
  return result
}

// Toggle active state quickly.
export async function toggleOfferwallActive(id: number, isActive: boolean) {
  await requireAdmin()
  await db
    .update(offerwall)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(offerwall.id, id))
  revalidatePath('/dashboard/offerwalls')
  revalidatePath('/publisher/offerwall')
  return { success: true }
}

// ==================== OFFERWALL GLOBAL SETTINGS ====================

export async function getOfferwallGlobalSettings() {
  await requireAdmin()
  const [defaultPointsPerDollar, approvalMode] = await Promise.all([
    getDefaultPointsPerDollar(),
    getOfferwallApprovalMode(),
  ])
  return { defaultPointsPerDollar, approvalMode }
}

export async function updateOfferwallGlobalSettings(data: {
  defaultPointsPerDollar?: number
  approvalMode?: OfferwallApprovalMode
}) {
  await requireAdmin()

  if (data.defaultPointsPerDollar !== undefined) {
    if (Number.isNaN(data.defaultPointsPerDollar) || data.defaultPointsPerDollar < 1) {
      throw new Error('Default points per dollar must be at least 1')
    }
    await setDefaultPointsPerDollar(data.defaultPointsPerDollar)
  }

  if (data.approvalMode !== undefined) {
    await setOfferwallApprovalMode(data.approvalMode)
  }

  revalidatePath('/dashboard/offerwalls')
  return { success: true }
}
