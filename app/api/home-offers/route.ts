import { NextResponse } from "next/server"
import { isLiveOffer } from '@/lib/live-offers'
import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { and, eq, desc } from "drizzle-orm"

// Dynamic route - don't prerender at build time
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const offers = await db
      .select({
        id: offer.id,
        name: offer.name,
        image: offer.image,
        category: offer.category,
        payoutAmount: offer.payoutAmount,
        epc: offer.epc,
      })
      .from(offer)
      .where(and(eq(offer.status, 'active'), isLiveOffer))
      .orderBy(desc(offer.popularity))
      .limit(30)

    return NextResponse.json({ offers })
  } catch (error) {
    console.error("Error fetching home offers:", error)
    return NextResponse.json({ offers: [] })
  }
}
