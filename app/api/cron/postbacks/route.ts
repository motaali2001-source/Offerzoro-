import { NextRequest, NextResponse } from "next/server"
import { isCronOrAdmin } from "@/lib/cron-auth"
import { runOutboundQueue } from "@/lib/postback/outbound"
import { runScheduledIfDue } from "@/lib/payouts/store"
import { settleReferrals } from "@/lib/programs/referrals"
import { ensureDefaultRules, runRules } from "@/lib/reversals/rules"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * Daily jobs: credits referral earnings, creates scheduled payouts on payout days, then sends every
 * postback that is due for a retry. Normal traffic already does
 * this every few seconds; this is the daily safety net (vercel.json), and the
 * URL an external scheduler can call more often: /api/cron/postbacks?key=CRON_SECRET
 */
export async function GET(request: NextRequest) {
  if (!(await isCronOrAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  // Referral earnings past the hold period go to balances first, so the
  // payout run below includes them.
  const referrals = await settleReferrals().catch((error) => ({ error: error instanceof Error ? error.message : "failed" }))
  // Reversal rules: flag / hold / pause when reversal rates get too high.
  const reversalRules = await ensureDefaultRules()
    .then(() => runRules())
    .catch((error) => ({ error: error instanceof Error ? error.message : "failed" }))
  // Payout days: create the scheduled payouts first (once per day).
  const payouts = await runScheduledIfDue().catch((error) => ({ ran: false, reason: error instanceof Error ? error.message : "failed" }))
  const outcomes = await runOutboundQueue({ limit: 200, budgetMs: 40_000 })
  const count = (status: string) => outcomes.filter((o) => o.status === status).length
  return NextResponse.json({
    success: true,
    processed: outcomes.length,
    sent: count("sent"),
    retrying: count("retry"),
    failed: count("failed"),
    skipped: count("skipped"),
    payouts,
    referrals,
    reversalRules,
  })
}
