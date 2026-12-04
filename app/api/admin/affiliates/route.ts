import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { affiliate } from "@/lib/db/schema"
import { desc } from "drizzle-orm"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = await getRequestSession()
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const affiliates = await db
      .select({
        id: affiliate.id,
        userId: affiliate.userId,
        visibleAffId: affiliate.visibleAffId,
        name: affiliate.name,
        email: affiliate.email,
        balance: affiliate.balance,
        pendingBalance: affiliate.pendingBalance,
        approvedBalance: affiliate.approvedBalance,
        totalEarnings: affiliate.totalEarnings,
        totalConversions: affiliate.totalConversions,
        paymentMethod: affiliate.payoutMethod,
        paymentDetails: affiliate.payoutDetails,
        status: affiliate.status,
        createdAt: affiliate.createdAt,
      })
      .from(affiliate)
      .orderBy(desc(affiliate.totalEarnings))

    return NextResponse.json({ affiliates })
  } catch (error) {
    console.error("Failed to fetch affiliates:", error)
    return NextResponse.json({ error: "Failed to fetch affiliates" }, { status: 500 })
  }
}
