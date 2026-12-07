import { NextResponse } from "next/server"
import { adminApiGuard } from "@/lib/admin/guard"
import { db } from "@/lib/db"
import { affiliate, payout } from "@/lib/db/schema"
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm"

/**
 * Admin payout queue.
 *
 * - requests: payout requests publishers made (money already taken from their
 *   withdrawable balance), waiting to be paid or rejected.
 * - awaiting: publishers with earnings that still need conversion approval
 *   (shown for context; approve them under Conversions).
 * - history: settled requests (paid or rejected).
 */
export async function GET() {
  try {
    const denied = await adminApiGuard("payouts")
    if (denied) return denied

    const payoutFields = {
      id: payout.id,
      affiliateId: payout.affiliateId,
      amount: payout.amount,
      currency: payout.currency,
      method: payout.method,
      status: payout.status,
      transactionId: payout.transactionId,
      payoutDetails: payout.payoutDetails,
      notes: payout.notes,
      processedAt: payout.processedAt,
      createdAt: payout.createdAt,
      affiliateName: affiliate.name,
      email: affiliate.email,
      visibleAffId: affiliate.visibleAffId,
      accountPayoutMethod: affiliate.payoutMethod,
      accountPayoutDetails: affiliate.payoutDetails,
      balance: affiliate.balance,
    }

    const [requests, history, awaiting, [totals]] = await Promise.all([
      db
        .select(payoutFields)
        .from(payout)
        .innerJoin(affiliate, eq(payout.affiliateId, affiliate.id))
        .where(inArray(payout.status, ["pending", "approved", "processing"]))
        .orderBy(asc(payout.createdAt)),
      db
        .select(payoutFields)
        .from(payout)
        .innerJoin(affiliate, eq(payout.affiliateId, affiliate.id))
        .where(inArray(payout.status, ["completed", "rejected"]))
        .orderBy(desc(sql`coalesce(${payout.processedAt}, ${payout.createdAt})`))
        .limit(100),
      db
        .select({
          affiliateId: affiliate.id,
          affiliateName: affiliate.name,
          email: affiliate.email,
          pendingBalance: affiliate.pendingBalance,
          balance: affiliate.balance,
        })
        .from(affiliate)
        .where(and(gt(affiliate.pendingBalance, "0")))
        .orderBy(desc(affiliate.pendingBalance))
        .limit(50),
      db
        .select({
          requested: sql<string>`coalesce(sum(case when ${payout.status} in ('pending','approved','processing') then ${payout.amount}::numeric end), 0)`,
          paidThisMonth: sql<string>`coalesce(sum(case when ${payout.status} = 'completed' and ${payout.processedAt} >= date_trunc('month', now()) then ${payout.amount}::numeric end), 0)`,
          paidAllTime: sql<string>`coalesce(sum(case when ${payout.status} = 'completed' then ${payout.amount}::numeric end), 0)`,
        })
        .from(payout),
    ])

    // What publishers could still request: positive balances only (a reversal
    // can leave a balance below zero; that isn't money you owe).
    const [{ available }] = await db
      .select({ available: sql<string>`coalesce(sum(greatest(${affiliate.balance}::numeric, 0)), 0)` })
      .from(affiliate)

    // payoutDetails is JSON: older rows hold a plain string, newer ones may hold
    // { method, details }. Always hand the page a readable string.
    const readable = <T extends { payoutDetails: unknown }>(rows: T[]) =>
      rows.map((r) => {
        const d = r.payoutDetails as unknown
        let text: string | null = null
        if (typeof d === "string") text = d
        else if (d && typeof d === "object") {
          const o = d as Record<string, unknown>
          text = typeof o.details === "string" ? o.details : JSON.stringify(o)
        }
        return { ...r, payoutDetails: text }
      })

    return NextResponse.json({
      requests: readable(requests),
      history: readable(history),
      awaiting,
      totals: {
        requested: Number(totals?.requested || 0),
        paidThisMonth: Number(totals?.paidThisMonth || 0),
        paidAllTime: Number(totals?.paidAllTime || 0),
        availableToWithdraw: Number(available || 0),
      },
    })
  } catch (error) {
    console.error("Failed to load payment requests:", error)
    return NextResponse.json({ error: "Failed to load payment requests" }, { status: 500 })
  }
}
