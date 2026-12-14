"use server"
import { queueRewardFor } from "@/lib/postback/reward"
import { logAudit } from "@/lib/ops/audit"
import { getAdminIdentity } from "@/lib/ops/access"

import { ensureOpsSchema } from '@/lib/ops/schema'
import { db } from "@/lib/db"
import { getRequestSession } from '@/lib/session'
import { conversion, affiliate, offerwallClick, user } from "@/lib/db/schema"
import { eq, sql, desc, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { deliverPublisherPostback } from "@/lib/postback/outbound"
import { ensureConversionColumns } from "@/lib/db/ensure-schema"

// Why a pending-only status change matched no row: missing vs. already decided.
async function conversionExists(conversionId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: conversion.id })
    .from(conversion)
    .where(eq(conversion.id, conversionId))
    .limit(1)
  return !!row
}

// Verify the current session belongs to an admin. The `role` column lives in
// the database (not on the Better Auth session), so we must look it up.
async function isAdmin() {
  const session = await getRequestSession()
  if (!session?.user) return false
  const [userData] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, session.user.id))
  return userData?.role === "admin"
}

// Get all pending conversions for admin review
export async function getPendingConversions() {
  if (!(await isAdmin())) {
    return { error: "Unauthorized" }
  }

  const pendingConversions = await db
    .select({
      id: conversion.id,
      clickId: conversion.clickId,
      affiliateId: conversion.affiliateId,
      offerId: conversion.offerId,
      revenue: conversion.revenue,
      payout: conversion.payout,
      status: conversion.status,
      ipAddress: conversion.ipAddress,
      createdAt: conversion.createdAt,
      affiliateName: affiliate.name,
      affiliateEmail: affiliate.email,
      visibleAffId: affiliate.visibleAffId,
    })
    .from(conversion)
    .leftJoin(affiliate, eq(conversion.affiliateId, affiliate.id))
    .where(eq(conversion.status, 'pending'))
    .orderBy(desc(conversion.createdAt))
    .limit(100)

  return { conversions: pendingConversions }
}

// Approve a conversion - move funds from pending to approved balance
export async function approveConversion(conversionId: number) {
  if (!(await isAdmin())) {
    return { error: "Unauthorized" }
  }

  try {
    await ensureConversionColumns()

    // Flip pending -> approved and move the funds in ONE transaction. The
    // status condition means a double-click or a parallel bulk approve can
    // only approve (and credit) a conversion once.
    const approved = await db.transaction(async (tx) => {
      const [conv] = await tx
        .update(conversion)
        .set({
          status: 'approved',
          updatedAt: new Date(),
        })
        .where(and(eq(conversion.id, conversionId), eq(conversion.status, 'pending')))
        .returning({ affiliateId: conversion.affiliateId, clickId: conversion.clickId, payout: conversion.payout })

      if (!conv) return null

      const payoutAmount = parseFloat(conv.payout?.toString() || '0')

      // Move funds from pending to approved balance
      await tx
        .update(affiliate)
        .set({
          pendingBalance: sql`GREATEST(COALESCE(${affiliate.pendingBalance}, 0) - ${payoutAmount}, 0)`,
          approvedBalance: sql`COALESCE(${affiliate.approvedBalance}, 0) + ${payoutAmount}`,
          balance: sql`COALESCE(${affiliate.balance}, 0) + ${payoutAmount}`, // Also update balance for withdrawals
        })
        .where(eq(affiliate.id, conv.affiliateId))

      // Update offerwall click status if exists
      await tx
        .update(offerwallClick)
        .set({ status: 'approved' })
        .where(eq(offerwallClick.clickId, conv.clickId))

      return conv
    })

    if (!approved) {
      return {
        error: (await conversionExists(conversionId)) ? "Conversion is not pending" : "Conversion not found",
      }
    }

    // The publisher's postback: queued once, sent now, retried automatically
    // if their server doesn't answer. Never throws.
    const delivery = await deliverPublisherPostback(conversionId)
    // The user on the publisher's offerwall gets their reward now.
    await queueRewardFor([conversionId], 'confirmed')
    await logAudit(await getAdminIdentity(), 'conversion.approve', `Approved conversion #${conversionId} ($${(parseFloat(String(approved.payout ?? 0)) || 0).toFixed(2)})`, { type: 'conversion', id: conversionId })

    revalidatePath('/dashboard')
    revalidatePath('/publisher')
    revalidatePath('/conversions')

    return {
      success: true,
      message:
        delivery.status === 'sent'
          ? 'Conversion approved and postback sent to publisher'
          : delivery.status === 'skipped'
            ? 'Conversion approved (publisher has no postback URL)'
            : "Conversion approved. The publisher's server didn't answer yet; the postback will be retried automatically",
      postback: delivery.status,
    }
  } catch (error) {
    console.error("Error approving conversion:", error)
    return { error: "Failed to approve conversion" }
  }
}

// Reject a conversion - remove from pending balance
export async function rejectConversion(conversionId: number, reason?: string) {
  if (!(await isAdmin())) {
    return { error: "Unauthorized" }
  }

  try {
    await ensureConversionColumns()
    await ensureOpsSchema()

    // Same single-transaction, pending-only pattern as approval.
    const rejected = await db.transaction(async (tx) => {
      const [conv] = await tx
        .update(conversion)
        .set({
          status: 'rejected',
          updatedAt: new Date(),
        })
        .where(and(eq(conversion.id, conversionId), eq(conversion.status, 'pending')))
        .returning({ affiliateId: conversion.affiliateId, clickId: conversion.clickId, payout: conversion.payout })

      if (!conv) return null

      const payoutAmount = parseFloat(conv.payout?.toString() || '0')

      // Remove from pending balance and total earnings
      await tx
        .update(affiliate)
        .set({
          pendingBalance: sql`GREATEST(COALESCE(${affiliate.pendingBalance}, 0) - ${payoutAmount}, 0)`,
          totalEarnings: sql`GREATEST(COALESCE(${affiliate.totalEarnings}, 0) - ${payoutAmount}, 0)`,
          totalConversions: sql`GREATEST(${affiliate.totalConversions} - 1, 0)`,
        })
        .where(eq(affiliate.id, conv.affiliateId))

      // Update offerwall click status if exists
      await tx
        .update(offerwallClick)
        .set({ status: 'rejected' })
        .where(eq(offerwallClick.clickId, conv.clickId))

      // The reason the publisher sees on their Reversals tab.
      await tx.execute(sql`insert into "reversal_note" ("conversion_id", "reason", "source") values (${conversionId}, ${(reason || '').trim().slice(0, 300) || 'Rejected after review'}, 'admin')
        on conflict ("conversion_id") do update set "reason" = excluded."reason", "source" = 'admin', "batch_id" = null, "created_at" = now()`)

      return conv
    })

    if (!rejected) {
      return {
        error: (await conversionExists(conversionId)) ? "Conversion is not pending" : "Conversion not found",
      }
    }

    revalidatePath('/dashboard')
    revalidatePath('/publisher')
    revalidatePath('/conversions')

    // Only sent if the user had been credited for it earlier.
    await queueRewardFor([conversionId], 'rejected')
    await logAudit(await getAdminIdentity(), 'conversion.reject', `Rejected conversion #${conversionId} ($${(parseFloat(String(rejected.payout ?? 0)) || 0).toFixed(2)})${reason?.trim() ? `: ${reason.trim().slice(0, 200)}` : ''}`, { type: 'conversion', id: conversionId })

    return { success: true, message: "Conversion rejected" }
  } catch (error) {
    console.error("Error rejecting conversion:", error)
    return { error: "Failed to reject conversion" }
  }
}

// Bulk approve conversions
export async function bulkApproveConversions(conversionIds: number[]) {
  if (!(await isAdmin())) {
    return { error: "Unauthorized" }
  }

  let approved = 0
  let failed = 0

  for (const id of conversionIds) {
    const result = await approveConversion(id)
    if (result.success) {
      approved++
    } else {
      failed++
    }
  }

  return { 
    success: true, 
    message: `Approved ${approved} conversions${failed > 0 ? `, ${failed} failed` : ''}` 
  }
}

// Get affiliate balance summary
export async function getAffiliateBalanceSummary(affiliateId: number) {
  if (!(await isAdmin())) return null
  const [aff] = await db
    .select({
      id: affiliate.id,
      visibleAffId: affiliate.visibleAffId,
      name: affiliate.name,
      pendingBalance: affiliate.pendingBalance,
      approvedBalance: affiliate.approvedBalance,
      balance: affiliate.balance,
      totalEarnings: affiliate.totalEarnings,
    })
    .from(affiliate)
    .where(eq(affiliate.id, affiliateId))
    .limit(1)

  return aff
}
