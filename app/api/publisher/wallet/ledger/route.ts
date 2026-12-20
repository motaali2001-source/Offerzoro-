import { NextResponse, type NextRequest } from "next/server"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getRequestSession } from "@/lib/session"
import { LEDGER_FILTERS, LEDGER_PERIODS, loadLedger, type LedgerFilter, type LedgerPeriod } from "@/lib/payouts/ledger"

export const dynamic = "force-dynamic"

/** One page of the signed-in publisher's ledger (every movement of money, with the balance after it). */
export async function GET(req: NextRequest) {
  const session = await getRequestSession()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const a = ((await db.execute(sql`select "id" from "affiliate" where "userId" = ${session.user.id} limit 1`)) as { rows?: { id: number }[] }).rows?.[0]
  if (!a) return NextResponse.json({ error: "No publisher account" }, { status: 404 })
  const p = req.nextUrl.searchParams
  const f = p.get("filter") as LedgerFilter | null
  const filter = LEDGER_FILTERS.some((x) => x.key === f) ? (f as LedgerFilter) : "all"
  const pr = p.get("period") as LedgerPeriod | null
  const period = LEDGER_PERIODS.some((x) => x.key === pr) ? (pr as LedgerPeriod) : "all"
  const page = await loadLedger(Number(a.id), {
    filter,
    period,
    q: p.get("q") ?? "",
    offset: Number(p.get("offset") ?? 0) || 0,
    limit: Math.min(Number(p.get("limit") ?? 25) || 25, 100),
  })
  return NextResponse.json(page, { headers: { "Cache-Control": "no-store" } })
}
