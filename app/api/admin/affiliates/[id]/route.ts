import { NextResponse } from "next/server"
import { adminApiGuard } from "@/lib/admin/guard"
import { setPublisherStatus } from "@/app/actions/admin-console"

/** Approve or reject a publisher application (used by the Publishers list). */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminApiGuard("publishers.manage")
  if (denied) return denied

  try {
    const { id } = await params
    const affiliateId = Number.parseInt(id, 10)
    const { action } = await request.json()
    if (!Number.isInteger(affiliateId) || (action !== "approve" && action !== "reject")) {
      return NextResponse.json({ error: "Unknown action" }, { status: 400 })
    }
    const res = await setPublisherStatus(affiliateId, action === "approve" ? "active" : "rejected")
    if ("error" in res) return NextResponse.json({ error: res.error }, { status: 409 })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update affiliate:", error)
    return NextResponse.json({ error: "Failed to update affiliate" }, { status: 500 })
  }
}
