import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { payout, affiliate } from "@/lib/db/schema"
import { eq, and, gte, sql } from "drizzle-orm"

export async function GET() {
  try {
    const session = await getRequestSession()
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get current month start
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

    // Pending requests - affiliates with pending balance > 0
    const pendingAffiliates = await db
      .select({ count: sql`COUNT(*)` })
      .from(affiliate)
      .where(and(
        sql`${affiliate.pendingBalance}::numeric > 0`,
      ))

    const totalPendingResult = await db
      .select({ total: sql`COALESCE(SUM(${affiliate.pendingBalance}), 0)` })
      .from(affiliate)
      .where(sql`${affiliate.pendingBalance}::numeric > 0`)

    // Approved payouts
    const approvedPayouts = await db
      .select({ count: sql`COUNT(*)` })
      .from(payout)
      .where(eq(payout.status, "pending"))

    const totalApprovedResult = await db
      .select({ total: sql`COALESCE(SUM(${payout.amount}), 0)` })
      .from(payout)
      .where(eq(payout.status, "pending"))

    // Paid this month
    const paidThisMonth = await db
      .select({ count: sql`COUNT(*)` })
      .from(payout)
      .where(and(
        eq(payout.status, "paid"),
        gte(payout.processedAt, monthStart)
      ))

    const paidThisMonthResult = await db
      .select({ total: sql`COALESCE(SUM(${payout.amount}), 0)` })
      .from(payout)
      .where(and(
        eq(payout.status, "paid"),
        gte(payout.processedAt, monthStart)
      ))

    // Total paid
    const totalPaidResult = await db
      .select({ total: sql`COALESCE(SUM(${payout.amount}), 0)` })
      .from(payout)
      .where(eq(payout.status, "paid"))

    // Rejected requests
    const rejectedRequests = await db
      .select({ count: sql`COUNT(*)` })
      .from(payout)
      .where(eq(payout.status, "rejected"))

    return NextResponse.json({
      pendingRequests: parseInt(pendingAffiliates[0]?.count?.toString() || "0"),
      totalPending: totalPendingResult[0]?.total?.toString() || "0",
      approvedRequests: parseInt(approvedPayouts[0]?.count?.toString() || "0"),
      totalApproved: totalApprovedResult[0]?.total?.toString() || "0",
      paidThisMonth: parseInt(paidThisMonth[0]?.count?.toString() || "0"),
      paidThisMonthAmount: paidThisMonthResult[0]?.total?.toString() || "0",
      totalPaid: totalPaidResult[0]?.total?.toString() || "0",
      rejectedRequests: parseInt(rejectedRequests[0]?.count?.toString() || "0"),
    })
  } catch (error) {
    console.error("[v0] Payment stats error:", error)
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 })
  }
}
