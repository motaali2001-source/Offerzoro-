import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import { affiliate } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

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
    const affiliateId = parseInt(id)
    const { action } = await request.json()

    if (action === "approve") {
      await db
        .update(affiliate)
        .set({ status: "active", updatedAt: new Date() })
        .where(eq(affiliate.id, affiliateId))
    } else if (action === "reject") {
      await db
        .update(affiliate)
        .set({ status: "rejected", updatedAt: new Date() })
        .where(eq(affiliate.id, affiliateId))
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update affiliate:", error)
    return NextResponse.json({ error: "Failed to update affiliate" }, { status: 500 })
  }
}
