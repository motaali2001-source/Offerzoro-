import { NextResponse } from "next/server"
import { adminApiGuard } from "@/lib/admin/guard"
import { computeCandidates, summarize } from "@/lib/payouts/store"

export const dynamic = "force-dynamic"

/** Who would be paid if payouts ran now (read-only). */
export async function GET() {
  const denied = await adminApiGuard("payouts")
  if (denied) return denied
  const all = await computeCandidates()
  const eligible = all.filter((c) => c.eligible)
  const skipped = all
    .filter((c) => !c.eligible)
    .sort((a, b) => Number(Boolean(a.reason?.startsWith("Below"))) - Number(Boolean(b.reason?.startsWith("Below"))) || b.amount - a.amount)
    .slice(0, 100)
  return NextResponse.json({ eligible, skipped, ...summarize(all) })
}
