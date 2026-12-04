import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { chargeback, affiliate, offer, conversion } from "@/lib/db/schema"
import { eq, desc, sql } from "drizzle-orm"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const chargebacks = await db
      .select({
        id: chargeback.id,
        conversionId: chargeback.conversionId,
        affiliateId: chargeback.affiliateId,
        affiliateName: affiliate.name,
        offerId: chargeback.offerId,
        offerName: offer.name,
        amount: chargeback.amount,
        reason: chargeback.reason,
        status: chargeback.status,
        processedAt: chargeback.processedAt,
        createdAt: chargeback.createdAt,
      })
      .from(chargeback)
      .innerJoin(affiliate, eq(chargeback.affiliateId, affiliate.id))
      .innerJoin(offer, eq(chargeback.offerId, offer.id))
      .orderBy(desc(chargeback.createdAt))

    return NextResponse.json({ chargebacks })
  } catch (error) {
    console.error("Failed to fetch chargebacks:", error)
    return NextResponse.json({ error: "Failed to fetch chargebacks" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { conversionId, reason } = await request.json()

    // Get conversion details
    const [conv] = await db
      .select()
      .from(conversion)
      .where(eq(conversion.id, conversionId))

    if (!conv) {
      return NextResponse.json({ error: "Conversion not found" }, { status: 404 })
    }

    const amount = parseFloat(conv.payout?.toString() || "0")

    // Create chargeback
    const [newChargeback] = await db
      .insert(chargeback)
      .values({
        userId: session.user.id,
        conversionId,
        affiliateId: conv.affiliateId,
        offerId: conv.offerId,
        amount: amount.toString(),
        reason,
        status: "pending",
      })
      .returning()

    // Update conversion status
    await db
      .update(conversion)
      .set({ status: "chargeback", updatedAt: new Date() })
      .where(eq(conversion.id, conversionId))

    return NextResponse.json({ chargeback: newChargeback })
  } catch (error) {
    console.error("Failed to create chargeback:", error)
    return NextResponse.json({ error: "Failed to create chargeback" }, { status: 500 })
  }
}
