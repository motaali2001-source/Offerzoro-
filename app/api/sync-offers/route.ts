import { NextRequest, NextResponse } from "next/server"
import { isCronOrAdmin } from "@/lib/cron-auth"
import { isAdminRequest } from "@/lib/cron-auth"
import { syncOffersIfDue } from "@/lib/networks/auto-sync"

export const maxDuration = 60

// Daily (vercel.json cron; Hobby plan), an outside scheduler every 30 minutes, and the admin "Sync offers" button:
// every connected network that isn't paused. Offerwalls also start it when
// the last sync is over 30 minutes old (lib/networks/auto-sync.ts).
// GET /api/sync-offers
export async function GET(request: NextRequest) {
  if (!(await isCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    const run = await syncOffersIfDue((await isAdminRequest()) ? "admin" : "schedule", { force: true })
    if (!run.ran) return NextResponse.json({ success: true, synced: 0, updated: 0, results: [], warnings: ["A sync started a few seconds ago. Try again in a moment."] })
    const results = run.results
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
