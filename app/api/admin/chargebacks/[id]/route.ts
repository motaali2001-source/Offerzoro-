import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { chargeback, affiliate, offer, conversion } from "@/lib/db/schema"
import { eq, sql } from "drizzle-orm"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const chargebackId = parseInt(id)
    const { action } = await request.json()

    // Get chargeback
    const [cb] = await db
      .select()
      .from(chargeback)
      .where(eq(chargeback.id, chargebackId))

    if (!cb) {
      return NextResponse.json({ error: "Chargeback not found" }, { status: 404 })
    }

    if (action === "approve") {
      const amount = parseFloat(cb.amount?.toString() || "0")

      // Deduct from affiliate balance
      await db
        .update(affiliate)
        .set({
          balance: sql`GREATEST(${affiliate.balance} - ${amount}, 0)`,
          totalEarnings: sql`GREATEST(${affiliate.totalEarnings} - ${amount}, 0)`,
          totalConversions: sql`GREATEST(${affiliate.totalConversions} - 1, 0)`,
        })
        .where(eq(affiliate.id, cb.affiliateId))

      // Update offer stats
      await db
        .update(offer)
        .set({
          totalConversions: sql`GREATEST(${offer.totalConversions} - 1, 0)`,
          totalRevenue: sql`GREATEST(${offer.totalRevenue} - ${amount}, 0)`,
        })
        .where(eq(offer.id, cb.offerId))
    } else if (action === "reject") {
      // Restore conversion status
      await db
        .update(conversion)
        .set({ status: "approved", updatedAt: new Date() })
        .where(eq(conversion.id, cb.conversionId))
    }

    // Update chargeback status
    await db
      .update(chargeback)
      .set({
        status: action === "approve" ? "approved" : "rejected",
        processedAt: new Date(),
      })
      .where(eq(chargeback.id, chargebackId))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to process chargeback:", error)
    return NextResponse.json({ error: "Failed to process chargeback" }, { status: 500 })
  }
}
