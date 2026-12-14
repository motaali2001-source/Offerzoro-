import { adminApiGuard } from "@/lib/admin/guard"
import { getAdminIdentity } from "@/lib/ops/access"
import { logAudit } from "@/lib/ops/audit"
import { NextRequest, NextResponse } from "next/server"

import { db } from "@/lib/db"
import { offer } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

async function checkAdmin() {
  // Offers & tracking team and owners only (see lib/ops/teams.ts)
  return (await adminApiGuard("offers.manage")) === null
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
    const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!raw || typeof raw !== "object") return NextResponse.json({ error: "Send the changes as JSON" }, { status: 400 })
    // Only the fields the admin screens edit; never ids, owners or timestamps.
    const EDITABLE = ["name", "description", "url", "image", "category", "payoutAmount", "payoutType", "status", "countries", "devices", "conversionEvents", "publisherCutPercent"]
    const body: Record<string, unknown> = Object.fromEntries(Object.entries(raw).filter(([k]) => EDITABLE.includes(k)))
    if (Object.keys(body).length === 0) return NextResponse.json({ error: "Nothing to change" }, { status: 400 })
    if ("status" in body && !["active", "paused", "inactive"].includes(String(body.status))) {
      return NextResponse.json({ error: "Unknown status" }, { status: 400 })
    }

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

    const me = await getAdminIdentity()
    const what = Object.keys(body)
    const summary =
      what.length === 1 && what[0] === "status"
        ? `${body.status === "active" ? "Made live" : "Paused"} offer ${updated.name}`
        : `Edited offer ${updated.name} (${what.join(", ")})`
    await logAudit(me, "offer.update", summary, { type: "offer", id: updated.id })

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
