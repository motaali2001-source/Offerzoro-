import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

/**
 * Disable all AdBreak offers (public endpoint for manual trigger)
 */
export async function POST() {
  try {
    // Update all AdBreak offers to paused status
    await db
      .update(offer)
      .set({
        status: "paused",
        updatedAt: new Date(),
      })
      .where(eq(offer.externalSource, "adbreak"))

    return NextResponse.json({
      success: true,
      message: "All AdBreak offers have been disabled",
    })
  } catch (error) {
    console.error("[v0] Error disabling AdBreak offers:", error)
    return NextResponse.json(
      { error: "Failed to disable AdBreak offers" },
      { status: 500 }
    )
  }
}
