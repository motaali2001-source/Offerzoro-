import { and, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliate, chargeback, conversion } from "@/lib/db/schema"

// Reversals ("chargebacks"): the network takes back a conversion it already
// paid for, so the publisher's earnings for it come off their balance at once.
// The balance may go below zero if the money was already withdrawn; their
// next earnings fill the gap.

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const money = (v: number) => (Math.round(v * 10000) / 10000).toFixed(4)

/**
 * Inside a transaction: reverse an APPROVED conversion and take its payout
 * back from the publisher. Returns false if it wasn't approved (nothing done).
 */
export async function reverseApproved(
  tx: Tx,
  conversionId: number,
  reason: string,
): Promise<{ ok: true; amount: number; affiliateId: number } | { ok: false }> {
  const [row] = await tx
    .update(conversion)
    .set({ status: "chargeback", updatedAt: new Date() })
    .where(and(eq(conversion.id, conversionId), eq(conversion.status, "approved")))
    .returning({ id: conversion.id, payout: conversion.payout, affiliateId: conversion.affiliateId, offerId: conversion.offerId, userId: conversion.userId })
  if (!row) return { ok: false }

  // The offerwall click stops counting for the user, unless another step of it still does.
  await tx.execute(sql`
    update offerwall_click w set status = 'rejected'
    where w."clickId" = (select "clickId" from conversion where id = ${row.id})
      and not exists (select 1 from conversion c where c."clickId" = w."clickId" and c.status in ('approved', 'pending'))
  `)

  const amount = Number.parseFloat(String(row.payout ?? 0)) || 0
  await tx.insert(chargeback).values({
    userId: row.userId,
    conversionId: row.id,
    affiliateId: row.affiliateId,
    offerId: row.offerId,
    amount: money(amount),
    reason: reason.slice(0, 500),
    status: "approved",
    processedAt: new Date(),
  })
  if (row.affiliateId) {
    await tx
      .update(affiliate)
      .set({
        balance: sql`COALESCE(${affiliate.balance}, 0) - ${amount}`,
        totalEarnings: sql`GREATEST(COALESCE(${affiliate.totalEarnings}, 0) - ${amount}, 0)`,
        totalConversions: sql`GREATEST(${affiliate.totalConversions} - 1, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(affiliate.id, row.affiliateId))
  }
  return { ok: true, amount, affiliateId: row.affiliateId }
}

/**
 * Reversals from before money was taken back automatically sit as pending
 * chargebacks: the conversion is reversed but the publisher still has the
 * money. This takes it back (each one once).
 */
export async function takeBackHeld(chargebackIds?: number[]): Promise<{ count: number; amount: number }> {
  const held = await db
    .select({ id: chargeback.id })
    .from(chargeback)
    .innerJoin(conversion, eq(conversion.id, chargeback.conversionId))
    .where(
      and(
        eq(chargeback.status, "pending"),
        eq(conversion.status, "chargeback"),
        chargebackIds?.length ? sql`${chargeback.id} in (${sql.join(chargebackIds.map((i) => sql`${i}`), sql`, `)})` : undefined,
      ),
    )

  let count = 0
  let total = 0
  for (const { id } of held) {
    const done = await db.transaction(async (tx) => {
      // Claim it first so two clicks can't take the money twice.
      const [cb] = await tx
        .update(chargeback)
        .set({ status: "approved", processedAt: new Date() })
        .where(and(eq(chargeback.id, id), eq(chargeback.status, "pending")))
        .returning({ amount: chargeback.amount, affiliateId: chargeback.affiliateId })
      if (!cb) return 0
      const amount = Number.parseFloat(String(cb.amount ?? 0)) || 0
      await tx
        .update(affiliate)
        .set({
          balance: sql`COALESCE(${affiliate.balance}, 0) - ${amount}`,
          totalEarnings: sql`GREATEST(COALESCE(${affiliate.totalEarnings}, 0) - ${amount}, 0)`,
          totalConversions: sql`GREATEST(${affiliate.totalConversions} - 1, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(affiliate.id, cb.affiliateId))
      return amount
    })
    if (done) {
      count++
      total += done
    }
  }
  return { count, amount: Math.round(total * 100) / 100 }
}
