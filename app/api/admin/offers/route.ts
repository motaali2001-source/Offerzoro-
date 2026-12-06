import { NextRequest, NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { isLiveOffer } from "@/lib/live-offers"
import { db } from "@/lib/db"
import { offer, user } from "@/lib/db/schema"
import { eq, ilike, and, desc, count, sql } from "drizzle-orm"
import { getDefaultPublisherCutPercent } from "@/lib/settings"
import { money4, publisherPayout } from "@/lib/payout-rules"

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    // Check role from database
    const [userData] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
    if (userData?.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const status = searchParams.get("status")
    const category = searchParams.get("category")
    const search = searchParams.get("search")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")
    const offset = (page - 1) * limit

    // OfferZoro runs on AdBreak Media only; other sources stay hidden here too.
    const conditions = [isLiveOffer]
    if (status && status !== "all") {
      conditions.push(eq(offer.status, status))
    }
    if (category && category !== "all") {
      conditions.push(eq(offer.category, category))
    }
    if (search) {
      conditions.push(ilike(offer.name, `%${search}%`))
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined

    // Get paginated offers
    const offers = await db
      .select()
      .from(offer)
      .where(whereClause)
      .orderBy(desc(offer.createdAt))
      .limit(limit)
      .offset(offset)

    // Get total count for pagination
    const [totalResult] = await db
      .select({ count: count() })
      .from(offer)
      .where(whereClause)
    
    const totalOffers = totalResult?.count || 0
    const totalPages = Math.ceil(totalOffers / limit)

    // Calculate stats (from all offers, not paginated)
    const [allOffers, converting] = await Promise.all([
      db.select({ status: offer.status, externalSource: offer.externalSource }).from(offer).where(isLiveOffer),
      db.execute(sql`
        select count(distinct "offerId")::int as n from conversion
        where status = 'approved' and "createdAt" >= now() - interval '30 days'
          and coalesce("externalOfferId", '') <> 'publisher-postback-test'
      `),
    ])
    const stats = {
      total: allOffers.length,
      active: allOffers.filter(o => o.status === "active").length,
      paused: allOffers.filter(o => o.status === "paused").length,
      external: allOffers.filter(o => o.externalSource).length,
      // Offers that earned at least one approved conversion in the last 30 days
      converting30: Number(((converting as { rows?: { n?: number }[] }).rows ?? [])[0]?.n ?? 0),
    }

    // What each offer pays the publisher after your margin, next to the gross.
    const defaultCut = await getDefaultPublisherCutPercent()
    return NextResponse.json({ 
      offers: offers.map((o) => ({ ...o, publisherPayout: money4(publisherPayout(Number(o.payoutAmount || 0), o, { defaultCut })) })),
      defaultCut,
      stats,
      pagination: {
        page,
        limit,
        total: totalOffers,
        totalPages,
      }
    })
  } catch (error) {
    console.error("Error fetching offers:", error)
    return NextResponse.json({ error: "Failed to fetch offers" }, { status: 500 })
  }
}
