import { NextRequest, NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { db } from "@/lib/db"
import { offer, user } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"

async function checkAdmin() {
  const session = await getRequestSession()
  if (!session?.user) return false
  const [userData] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  return userData?.role === "admin"
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!await checkAdmin()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const offerId = parseInt(id)
    const body = await req.json()

    // Normalize the per-offer cut so a numeric value from the client is stored
    // correctly and an empty value clears it back to the platform default.
    if ("publisherCutPercent" in body) {
      const v = body.publisherCutPercent
      body.publisherCutPercent =
        v === null || v === undefined || v === ""
          ? null
          : Math.min(100, Math.max(0, Number(v))).toString()
    }

    const [updated] = await db
      .update(offer)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(offer.id, offerId))
      .returning()

    if (!updated) {
      return NextResponse.json({ error: "Offer not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, offer: updated })
  } catch (error) {
    console.error("Error updating offer:", error)
    return NextResponse.json({ error: "Failed to update offer" }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!await checkAdmin()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const offerId = parseInt(id)

    await db.delete(offer).where(eq(offer.id, offerId))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting offer:", error)
    return NextResponse.json({ error: "Failed to delete offer" }, { status: 500 })
  }
}
