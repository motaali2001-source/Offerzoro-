import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { offerwallClick, offerwall } from "@/lib/db/schema"
import { eq, and, sql } from "drizzle-orm"

export async function GET(request: NextRequest) {
  const apiKey = request.nextUrl.searchParams.get("api_key")
  const userId = request.nextUrl.searchParams.get("user_id")
  
  if (!apiKey || !userId) {
    return NextResponse.json({ error: "API key and user_id required" }, { status: 400 })
  }
  
  // Get offerwall
  const [wall] = await db
    .select()
    .from(offerwall)
    .where(eq(offerwall.apiKey, apiKey))
    .limit(1)
  
  if (!wall) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 404 })
  }
  
  // Get user's points balance (sum of converted clicks)
  const result = await db
    .select({
      totalPoints: sql<number>`COALESCE(SUM(CASE WHEN status = 'converted' THEN "pointsAwarded" ELSE 0 END), 0)`,
      pendingPoints: sql<number>`COALESCE(SUM(CASE WHEN status = 'clicked' THEN "pointsAwarded" ELSE 0 END), 0)`,
      completedOffers: sql<number>`COUNT(CASE WHEN status = 'converted' THEN 1 END)`,
      totalClicks: sql<number>`COUNT(*)`,
    })
    .from(offerwallClick)
    .where(
      and(
        eq(offerwallClick.offerwallId, wall.id),
        eq(offerwallClick.externalUserId, userId)
      )
    )
  
  const stats = result[0] || { totalPoints: 0, pendingPoints: 0, completedOffers: 0, totalClicks: 0 }
  
  return NextResponse.json({
    userId,
    balance: Number(stats.totalPoints),
    pending: Number(stats.pendingPoints),
    completedOffers: Number(stats.completedOffers),
    totalClicks: Number(stats.totalClicks),
  })
}
