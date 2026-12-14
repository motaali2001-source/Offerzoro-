"use server"
import { queueRewardFor } from "@/lib/postback/reward"
import { logAudit } from "@/lib/ops/audit"

import { requirePermission } from "@/lib/ops/access"
import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { requireAdminRole } from "@/lib/admin/guard"
import { reverseApproved, takeBackHeld } from "@/lib/admin/reversals"
import { balanceMismatches, fixBalance, type BalanceRow } from "@/lib/admin/ledger"
import { ensureOpsSchema } from "@/lib/ops/schema"

export interface ReversalRow {
  conversionId: number
  chargebackId: number | null
  date: string
  offer: string
  publisherId: number
  publisher: string
  /** What the publisher had earned (taken back). */
  amount: number
  /** What the network had paid you. */
  revenue: number
  reason: string | null
  /** True for old reversals whose money is still on the publisher's balance. */
  held: boolean
  takenBackAt: string | null
}

/** Reversed conversions, newest first. */
export async function getReversals(limit = 200): Promise<{ rows: ReversalRow[]; held: { count: number; amount: number } }> {
  await requireAdminRole()
  const res = await db.execute(sql`
    select c.id as conversion_id, b.id as chargeback_id, c."createdAt" as created_at,
      coalesce(o.name, c."offerName", 'Unknown offer') as offer,
      c."affiliateId" as publisher_id, coalesce(a.name, 'Publisher #' || c."affiliateId") as publisher,
      coalesce(c.payout::numeric, 0) as amount, coalesce(c.revenue::numeric, c.payout::numeric, 0) as revenue,
      b.reason, b.status as cb_status, b."processedAt" as processed_at
    from conversion c
    left join lateral (
      select id, reason, status, "processedAt" from chargeback where "conversionId" = c.id order by id desc limit 1
    ) b on true
    left join offer o on o.id = c."offerId"
    left join affiliate a on a.id = c."affiliateId"
    where c.status = 'chargeback'
    order by c."updatedAt" desc nulls last, c.id desc
    limit ${Math.min(Math.max(limit, 1), 500)}
  `)
  const rows = ((res as unknown as { rows: Record<string, unknown>[] }).rows ?? []).map((r) => ({
    conversionId: Number(r.conversion_id),
    chargebackId: r.chargeback_id == null ? null : Number(r.chargeback_id),
    date: new Date(String(r.created_at)).toISOString(),
    offer: String(r.offer),
    publisherId: Number(r.publisher_id),
    publisher: String(r.publisher),
    amount: Number(r.amount) || 0,
    revenue: Number(r.revenue) || 0,
    reason: r.reason ? String(r.reason) : null,
    held: r.cb_status === "pending",
    takenBackAt: r.processed_at ? new Date(String(r.processed_at)).toISOString() : null,
  }))
  const heldRows = rows.filter((r) => r.held)
  return { rows, held: { count: heldRows.length, amount: Math.round(heldRows.reduce((s, r) => s + r.amount, 0) * 100) / 100 } }
}

/** Takes back the money of older reversals that still sit on publisher balances. */
export async function takeBackReversals(chargebackIds?: number[]) {
  await requirePermission("balance.adjust")
  await requireAdminRole()
  const result = await takeBackHeld(chargebackIds?.filter((i) => Number.isInteger(i)))
  revalidatePath("/dashboard/conversions")
  revalidatePath("/dashboard")
  return result
}

/** Reverse an approved conversion yourself (fraud, duplicate): its payout comes off the publisher's balance. */
export async function reverseConversion(conversionId: number, reason: string) {
  const me = await requirePermission("conversions.review")
  await requireAdminRole()
  if (!Number.isInteger(conversionId)) return { error: "Invalid conversion" as const }
  const why = (reason || "").trim().slice(0, 300)
  await ensureOpsSchema()
  const done = await db.transaction(async (tx) => {
    const r = await reverseApproved(tx, conversionId, why ? `Reversed by admin: ${why}` : "Reversed by admin")
    // The reason the publisher sees on their Reversals tab.
    if (r.ok) {
      await tx.execute(sql`insert into "reversal_note" ("conversion_id", "reason", "source") values (${conversionId}, ${why || "Reversed after review"}, 'admin')
        on conflict ("conversion_id") do update set "reason" = excluded."reason", "source" = 'admin', "batch_id" = null, "created_at" = now()`)
    }
    return r
  })
  if (!done.ok) return { error: "Only approved conversions can be reversed" as const }
  await queueRewardFor([conversionId], "rejected")
  await logAudit(me, "conversion.reverse", `Reversed conversion #${conversionId} ($${done.amount.toFixed(2)})${why ? `: ${why}` : ""}`, { type: "conversion", id: conversionId })
  revalidatePath("/dashboard/conversions")
  revalidatePath("/dashboard")
  return { ok: true as const, amount: done.amount }
}

/** Publishers whose stored balance doesn't match their conversions and payouts. */
export async function getBalanceMismatches(): Promise<BalanceRow[]> {
  await requireAdminRole()
  return balanceMismatches()
}

export async function fixPublisherBalance(affiliateId: number) {
  await requirePermission("balance.adjust")
  await requireAdminRole()
  if (!Number.isInteger(affiliateId)) return { error: "Invalid publisher" as const }
  const row = await fixBalance(affiliateId)
  if (!row) return { error: "Publisher not found" as const }
  revalidatePath("/dashboard")
  revalidatePath(`/dashboard/affiliates/${affiliateId}`)
  return { ok: true as const, balance: row.expected.available, pending: row.expected.pending }
}
