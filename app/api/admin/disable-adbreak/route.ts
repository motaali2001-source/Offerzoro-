import { NextResponse } from "next/server"
import { isAdminRequest } from "@/lib/cron-auth"
import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

/**
 * Pause every AdBreak offer (admin only)
 */
export async function POST() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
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
