import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { affiliate } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { getPublisherMetrics } from "@/lib/metrics"

export async function GET() {
  try {
    const session = await getRequestSession()
    
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get affiliate data
    const affData = await db
      .select()
      .from(affiliate)
      .where(eq(affiliate.userId, session.user.id))
      .limit(1)

    if (!affData || affData.length === 0) {
      return NextResponse.json({
        totalClicks: 0,
        totalConversions: 0,
        totalEarnings: 0,
        totalRevenue: 0,
      })
    }

    const aff = affData[0]

    // Same calculation as the dashboard's server render (lib/metrics.ts):
    // tracking + offerwall clicks, conversions excluding rejected/test rows.
    const metrics = await getPublisherMetrics(aff.id)

    const stats = {
      totalClicks: metrics.totalClicks,
      totalConversions: metrics.totalConversions,
      totalEarnings: metrics.totalEarnings,
      metrics,
      balance: parseFloat(aff.balance?.toString() || "0"),
      pendingBalance: parseFloat(aff.pendingBalance?.toString() || "0"),
      approvedBalance: parseFloat(aff.approvedBalance?.toString() || "0"),
    }

    return NextResponse.json(stats)
  } catch (error) {
    console.error("[v0] Error fetching publisher stats:", error)
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    )
  }
}
