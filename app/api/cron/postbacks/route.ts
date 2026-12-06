import { NextRequest, NextResponse } from "next/server"
import { isCronOrAdmin } from "@/lib/cron-auth"
import { runOutboundQueue } from "@/lib/postback/outbound"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * Sends every postback that is due for a retry. Normal traffic already does
 * this every few seconds; this is the daily safety net (vercel.json), and the
 * URL an external scheduler can call more often: /api/cron/postbacks?key=CRON_SECRET
 */
export async function GET(request: NextRequest) {
  if (!(await isCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const outcomes = await runOutboundQueue({ limit: 200, budgetMs: 50_000 })
  const count = (status: string) => outcomes.filter((o) => o.status === status).length
  return NextResponse.json({
    success: true,
    processed: outcomes.length,
    sent: count("sent"),
    retrying: count("retry"),
    failed: count("failed"),
    skipped: count("skipped"),
  })
}
