'use server'

import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { offerwall, affiliate, user } from '@/lib/db/schema'
import { desc, eq } from 'drizzle-orm'

import { revalidatePath } from 'next/cache'
import { requirePermission } from '@/lib/ops/access'
import { logAudit } from '@/lib/ops/audit'
import { getWallRules, saveWallRules, setWallReview, type WallRules } from '@/lib/ops/wall-rules'
import { emailWallDecision } from '@/lib/ops/wall-notify'
import { getDefaultPointsPerDollar, setDefaultPointsPerDollar, getOfferwallApprovalMode, setOfferwallApprovalMode, type OfferwallApprovalMode } from '@/lib/settings'
import { background } from '@/lib/ops/background'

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
  const me = await requirePermission('offers.manage')
  const [wall] = await db
    .update(offerwall)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(offerwall.id, id))
    .returning({ name: offerwall.name })
  if (!wall) throw new Error('Offerwall not found')
  // Paused by an admin = locked: the publisher can't switch it back on.
  const status = isActive ? 'approved' : 'suspended'
  await setWallReview(id, status, me, null)
  await logAudit(me, isActive ? 'wall.live' : 'wall.pause', `${isActive ? 'Turned on' : 'Paused'} offerwall “${wall.name}”`, { type: 'offerwall', id })
  background(() => emailWallDecision(id, status))
  revalidatePath('/dashboard/offerwalls')
  revalidatePath('/publisher/offerwall')
  return { success: true }
}

/** Approve or turn down a new wall waiting for review. */
export async function reviewOfferwall(id: number, decision: 'approve' | 'reject', note?: string) {
  const me = await requirePermission('offers.manage')
  const reason = (note ?? '').trim().slice(0, 600)
  if (decision === 'reject' && reason.length < 4) throw new Error('Tell the publisher what to change')
  const [wall] = await db
    .update(offerwall)
    .set({ isActive: decision === 'approve', updatedAt: new Date() })
    .where(eq(offerwall.id, id))
    .returning({ name: offerwall.name })
  if (!wall) throw new Error('Offerwall not found')
  const status = decision === 'approve' ? 'approved' : 'rejected'
  await setWallReview(id, status, me, reason || null)
  await logAudit(me, decision === 'approve' ? 'wall.approve' : 'wall.reject', `${decision === 'approve' ? 'Approved' : 'Turned down'} offerwall “${wall.name}”`, { type: 'offerwall', id }, reason ? { note: reason } : undefined)
  background(() => emailWallDecision(id, status, reason))
  revalidatePath('/dashboard/offerwalls')
  revalidatePath('/publisher/offerwall')
  return { success: true }
}

/** Limits every publisher's walls follow: how many, the reward range and whether new walls need approval. */
export async function saveOfferwallRules(input: Partial<WallRules>) {
  const me = await requirePermission('offers.manage')
  const before = await getWallRules()
  const rules = await saveWallRules(input)
  const changes = (Object.keys(rules) as (keyof WallRules)[]).filter((k) => rules[k] !== before[k]).map((k) => `${k}: ${before[k]} → ${rules[k]}`)
  if (changes.length) await logAudit(me, 'wall.rules', `Changed offerwall rules (${changes.join(', ')})`, undefined, { before, after: rules })
  revalidatePath('/dashboard/offerwalls')
  revalidatePath('/publisher/offerwall')
  return rules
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
  const me = await requirePermission(data.approvalMode !== undefined ? 'settings.manage' : 'offers.manage')

  if (data.defaultPointsPerDollar !== undefined) {
    if (Number.isNaN(data.defaultPointsPerDollar) || data.defaultPointsPerDollar < 1) {
      throw new Error('Default points per dollar must be at least 1')
    }
    await setDefaultPointsPerDollar(data.defaultPointsPerDollar)
    await logAudit(me, 'wall.default_rate', `Set the default reward rate to ${data.defaultPointsPerDollar} per $1`)
  }

  if (data.approvalMode !== undefined) {
    await setOfferwallApprovalMode(data.approvalMode)
  }

  revalidatePath('/dashboard/offerwalls')
  return { success: true }
}
