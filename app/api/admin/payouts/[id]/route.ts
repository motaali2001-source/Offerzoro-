import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { payout, affiliate } from "@/lib/db/schema"
import { and, eq, inArray, sql } from "drizzle-orm"
import { sendPayoutProcessedEmail } from "@/lib/email"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getRequestSession()
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const payoutId = parseInt(id)
    const { action, transactionId, payoutDetails, reason } = await request.json()

    // Get payout
    const [p] = await db
      .select()
      .from(payout)
      .where(eq(payout.id, payoutId))

    if (!p) {
      return NextResponse.json({ error: "Payout not found" }, { status: 404 })
    }

    let emailSent = false
    const amount = parseFloat(p.amount?.toString() || "0")

    if (action === "complete") {
      // Only an open request can be paid; the conditional update makes a
      // double click (or two admins at once) a no-op instead of a second payment.
      const [updated] = await db
        .update(payout)
        .set({
          status: "completed",
          transactionId: transactionId || p.transactionId || null,
          ...(payoutDetails !== undefined && payoutDetails !== null ? { payoutDetails } : {}),
          processedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(payout.id, payoutId), inArray(payout.status, ["pending", "approved", "processing"])))
        .returning({ id: payout.id })
      if (!updated) {
        return NextResponse.json({ error: `This payout is already ${p.status}.` }, { status: 409 })
      }

      try {
        const [aff] = await db
          .select({ email: affiliate.email, name: affiliate.name })
          .from(affiliate)
          .where(eq(affiliate.id, p.affiliateId))
        if (aff?.email) {
          const emailResult = await sendPayoutProcessedEmail(
            aff.email,
            aff.name || "Publisher",
            `$${amount.toFixed(2)}`,
            (p.method || "paypal").replace("_", " "),
            transactionId || p.transactionId || undefined,
          )
          emailSent = emailResult.success
        }
      } catch (emailError) {
        console.error("[payouts] confirmation email failed:", emailError)
      }
    } else if (action === "reject") {
      // Refund the requested amount to the publisher's withdrawable balance,
      // exactly once, in the same transaction as the status change.
      const rejected = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(payout)
          .set({ status: "rejected", notes: typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 500) : p.notes, processedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(payout.id, payoutId), inArray(payout.status, ["pending", "approved", "processing"])))
          .returning({ id: payout.id })
        if (!row) return false
        await tx
          .update(affiliate)
          .set({ balance: sql`COALESCE(${affiliate.balance}, 0) + ${amount}`, updatedAt: new Date() })
          .where(eq(affiliate.id, p.affiliateId))
        return true
      })
      if (!rejected) {
        return NextResponse.json({ error: `This payout is already ${p.status}.` }, { status: 409 })
      }
    } else {
      return NextResponse.json({ error: "Unknown action" }, { status: 400 })
    }

    return NextResponse.json({ success: true, emailSent })
  } catch (error) {
    console.error("Failed to process payout:", error)
    return NextResponse.json({ error: "Failed to process payout" }, { status: 500 })
  }
}
