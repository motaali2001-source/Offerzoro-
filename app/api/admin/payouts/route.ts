import { adminApiGuard } from "@/lib/admin/guard"
import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { db } from "@/lib/db"
import { payout, affiliate } from "@/lib/db/schema"
import { eq, desc, sql } from "drizzle-orm"

export const dynamic = "force-dynamic"

export async function GET() {
  const denied = await adminApiGuard("payouts")
  if (denied) return denied

  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payouts = await db
      .select({
        id: payout.id,
        affiliateId: payout.affiliateId,
        affiliateName: affiliate.name,
        affiliateEmail: affiliate.email,
        amount: payout.amount,
        method: payout.method,
        status: payout.status,
        notes: payout.notes,
        transactionId: payout.transactionId,
        payoutDetails: payout.payoutDetails,
        processedAt: payout.processedAt,
        createdAt: payout.createdAt,
      })
      .from(payout)
      .innerJoin(affiliate, eq(payout.affiliateId, affiliate.id))
      .orderBy(desc(payout.createdAt))

    return NextResponse.json({ payouts })
  } catch (error) {
    console.error("Failed to fetch payouts:", error)
    return NextResponse.json({ error: "Failed to fetch payouts" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const denied = await adminApiGuard("payouts.manage")
  if (denied) return denied

  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { affiliateId, amount, method, notes, payoutDetails } = await request.json()

    // Verify affiliate has sufficient balance
    const [aff] = await db
      .select()
      .from(affiliate)
      .where(eq(affiliate.id, affiliateId))

    if (!aff) {
      return NextResponse.json({ error: "Affiliate not found" }, { status: 404 })
    }

    const balance = parseFloat(aff.balance?.toString() || "0")
    const payoutAmount = parseFloat(amount)

    if (payoutAmount > balance) {
      return NextResponse.json({ error: "Insufficient balance" }, { status: 400 })
    }

    // Create payout
    const [newPayout] = await db
      .insert(payout)
      .values({
        userId: session.user.id,
        affiliateId,
        amount: payoutAmount.toString(),
        method,
        notes,
        payoutDetails: payoutDetails ?? aff.payoutDetails ?? null,
        status: "pending",
      })
      .returning()

    // Deduct from affiliate balance
    await db
      .update(affiliate)
      .set({
        balance: sql`${affiliate.balance} - ${payoutAmount}`,
      })
      .where(eq(affiliate.id, affiliateId))

    return NextResponse.json({ payout: newPayout })
  } catch (error) {
    console.error("Failed to create payout:", error)
    return NextResponse.json({ error: "Failed to create payout" }, { status: 500 })
  }
}
