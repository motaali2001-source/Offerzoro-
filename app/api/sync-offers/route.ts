import { NextRequest, NextResponse } from "next/server"
import { isCronOrAdmin } from "@/lib/cron-auth"
import { getPausedSources } from "@/lib/network-control"
import { syncAllNetworks } from "@/lib/networks/registry"

export const maxDuration = 60

// Daily sync (vercel.json cron) and the admin "Sync offers" button: every
// connected network (AdBreak Media, Torox) that isn't paused.
// GET /api/sync-offers
export async function GET(request: NextRequest) {
  if (!(await isCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    const results = await syncAllNetworks(await getPausedSources())
    const n = (r: unknown, ...keys: string[]) => keys.reduce((s, k) => s + (Number((r as Record<string, unknown> | undefined)?.[k]) || 0), 0)
    const synced = results.reduce((s, r) => s + n(r.result, "synced", "created"), 0)
    const updated = results.reduce((s, r) => s + n(r.result, "updated"), 0)
    const failed = results.filter((r) => !r.ok)
    const ran = results.filter((r) => r.result !== undefined)
    if (failed.length && !ran.length) {
      return NextResponse.json({ success: false, error: failed.map((r) => `${r.name}: ${r.error}`).join(" · "), results }, { status: 500 })
    }
    return NextResponse.json({ success: true, synced, updated, results, warnings: failed.map((r) => `${r.name}: ${r.error}`) })
  } catch (error) {
    console.error("[sync] error:", error)
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Sync failed" }, { status: 500 })
  }
}
