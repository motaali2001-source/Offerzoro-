import { NextRequest, NextResponse } from "next/server"
import { syncAdBreakOffers } from "@/lib/adbreak"
import { getPausedSources } from "@/lib/network-control"

// Scheduled offer sync. OfferZoro runs on AdBreak Media only.
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    const paused = await getPausedSources()
    if (paused.has("adbreak")) return NextResponse.json({ success: true, skipped: "AdBreak Media is paused by an admin" })
    const startTime = Date.now()
    const result = await syncAdBreakOffers()
    return NextResponse.json({ success: true, duration: `${Date.now() - startTime}ms`, results: [result] })
  } catch (error) {
    console.error("[Cron] Sync error:", error)
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Sync failed" }, { status: 500 })
  }
}
