import { NextRequest, NextResponse } from "next/server"
import { getPausedSources } from "@/lib/network-control"
import { syncAllNetworks } from "@/lib/networks/registry"
import { isCronOrAdmin } from "@/lib/cron-auth"

export const maxDuration = 60

// Scheduled offer sync: every connected network that isn't paused.
export async function GET(request: NextRequest) {
  // Same rule as the other scheduled URLs: the cron secret, Vercel's scheduler, or a signed-in admin.
  if (!(await isCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const startTime = Date.now()
  const results = await syncAllNetworks(await getPausedSources())
  return NextResponse.json({ success: results.every((r) => r.ok), duration: `${Date.now() - startTime}ms`, results })
}
