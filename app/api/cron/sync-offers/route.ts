import { NextRequest, NextResponse } from "next/server"
import { getPausedSources } from "@/lib/network-control"
import { syncAllNetworks } from "@/lib/networks/registry"

export const maxDuration = 60

// Scheduled offer sync: every connected network that isn't paused.
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const startTime = Date.now()
  const results = await syncAllNetworks(await getPausedSources())
  return NextResponse.json({ success: results.every((r) => r.ok), duration: `${Date.now() - startTime}ms`, results })
}
