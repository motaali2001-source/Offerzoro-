import { db } from "@/lib/db"
import { affiliate, conversion, payout } from "@/lib/db/schema"
import { desc, eq, sql } from "drizzle-orm"

export const PAYOUT_MINIMUM = 50
export const PAYOUT_TERMS = "NET 45"

export interface PayoutRow {
  id: number
  amount: number
  status: string
  method: string
  transactionId: string | null
  createdAt: string
  processedAt: string | null
}

export interface PaymentSummary {
  affiliateId: number | null
  visibleAffId: string | null
  /** Money the publisher can withdraw now (approved earnings minus requested payouts). */
  available: number
  /** Earnings from conversions that are still being reviewed. */
  pending: number
  /** All approved earnings over time. */
  lifetime: number
  todayEarnings: number
  totalConversions: number
  /** Payout requests that are waiting to be paid. */
  requested: number
  /** Payouts already sent. */
  paidOut: number
  method: { type: string; details: string } | null
  payouts: PayoutRow[]
  payoutTerms: string
  minimum: number
}

const n = (v: unknown) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

/**
 * Everything the Payments page shows, straight from the database.
 * Balances follow how the rest of the app writes them: a postback adds to
 * pendingBalance, approval moves it to approvedBalance and balance, and a
 * payout request takes it out of balance.
 */
export async function loadPaymentSummary(userId: string): Promise<PaymentSummary> {
  const [pub] = await db
    .select({
      id: affiliate.id,
      visibleAffId: affiliate.visibleAffId,
      balance: affiliate.balance,
      pendingBalance: affiliate.pendingBalance,
      approvedBalance: affiliate.approvedBalance,
      totalConversions: affiliate.totalConversions,
      payoutMethod: affiliate.payoutMethod,
      payoutDetails: affiliate.payoutDetails,
    })
    .from(affiliate)
    .where(eq(affiliate.userId, userId))
    .limit(1)

  if (!pub) {
    return {
      affiliateId: null,
      visibleAffId: null,
      available: 0,
      pending: 0,
      lifetime: 0,
      todayEarnings: 0,
      totalConversions: 0,
      requested: 0,
      paidOut: 0,
      method: null,
      payouts: [],
      payoutTerms: PAYOUT_TERMS,
      minimum: PAYOUT_MINIMUM,
    }
  }

  const [today, rows] = await Promise.all([
    db
      .select({
        today: sql<number>`coalesce(sum(${conversion.payout}::numeric) filter (where ${conversion.createdAt} >= current_date and ${conversion.status} <> 'rejected'), 0)`,
      })
      .from(conversion)
      .where(eq(conversion.affiliateId, pub.id)),
    db
      .select({
        id: payout.id,
        amount: payout.amount,
        status: payout.status,
        method: payout.method,
        transactionId: payout.transactionId,
        createdAt: payout.createdAt,
        processedAt: payout.processedAt,
      })
      .from(payout)
      .where(eq(payout.affiliateId, pub.id))
      .orderBy(desc(payout.createdAt))
      .limit(100),
  ])

  const payouts: PayoutRow[] = rows.map((r) => ({
    id: r.id,
    amount: n(r.amount),
    status: r.status,
    method: r.method,
    transactionId: r.transactionId,
    createdAt: new Date(r.createdAt).toISOString(),
    processedAt: r.processedAt ? new Date(r.processedAt).toISOString() : null,
  }))

  return {
    affiliateId: pub.id,
    visibleAffId: pub.visibleAffId ? String(pub.visibleAffId) : null,
    available: n(pub.balance),
    pending: n(pub.pendingBalance),
    lifetime: n(pub.approvedBalance),
    todayEarnings: n(today[0]?.today),
    totalConversions: pub.totalConversions || 0,
    requested: payouts.filter((p) => p.status === "pending" || p.status === "approved").reduce((s, p) => s + p.amount, 0),
    paidOut: payouts.filter((p) => p.status === "completed" || p.status === "paid").reduce((s, p) => s + p.amount, 0),
    method: pub.payoutMethod && pub.payoutDetails ? { type: pub.payoutMethod, details: pub.payoutDetails } : null,
    payouts,
    payoutTerms: PAYOUT_TERMS,
    minimum: PAYOUT_MINIMUM,
  }
}
