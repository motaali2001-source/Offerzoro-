import { NextResponse } from "next/server"
import { syncAdBreakOffers } from "@/lib/adbreak"
import { getPausedSources } from "@/lib/network-control"

// Daily sync (vercel.json cron) and the admin "Sync offers" button.
// OfferZoro runs on AdBreak Media only.
// GET /api/sync-offers
export async function GET() {
  try {
    const paused = await getPausedSources()
    if (paused.has("adbreak")) {
      return NextResponse.json({ success: true, skipped: "AdBreak Media is paused by an admin", synced: 0, updated: 0 })
    }
    const result = await syncAdBreakOffers()
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error("[sync] AdBreak Media sync error:", error)
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "AdBreak Media sync failed" }, { status: 500 })
  }
}
