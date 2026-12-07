import { adminApiGuard } from "@/lib/admin/guard"
import { NextRequest, NextResponse } from "next/server"

import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { inArray } from "drizzle-orm"

async function checkAdmin() {
  // Offers & tracking team and owners only (see lib/ops/teams.ts)
  return (await adminApiGuard("offers.manage")) === null
}

export async function POST(req: NextRequest) {
  try {
    if (!await checkAdmin()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { ids, action } = body

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "No offers selected" }, { status: 400 })
    }

    if (!["activate", "pause", "delete"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    if (action === "delete") {
      await db.delete(offer).where(inArray(offer.id, ids))
    } else {
      const status = action === "activate" ? "active" : "paused"
      await db
        .update(offer)
        .set({ status, updatedAt: new Date() })
        .where(inArray(offer.id, ids))
    }

    return NextResponse.json({ success: true, count: ids.length })
  } catch (error) {
    console.error("Error processing bulk action:", error)
    return NextResponse.json({ error: "Failed to process bulk action" }, { status: 500 })
  }
}
