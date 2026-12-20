import { NextResponse, type NextRequest } from "next/server"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getRequestSession } from "@/lib/session"
import { LEDGER_FILTERS, LEDGER_PERIODS, loadLedger, type LedgerEntry, type LedgerFilter, type LedgerPeriod } from "@/lib/payouts/ledger"
import { PAYOUT_TZ } from "@/lib/payouts/config"

export const dynamic = "force-dynamic"

const cell = (v: string | number) => {
  const s = String(v)
  // Quote everything, and keep spreadsheet formulas from running (plain numbers stay numbers).
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}

/** Amounts keep their fractions of a cent (up to 4 places) so the statement adds up to the balance. */
const exact = (v: number) => v.toFixed(4).replace(/0{1,2}$/, "")

const TYPE: Record<LedgerEntry["kind"], string> = {
  earning: "Earning",
  review: "Earning in review",
  bonus: "Level bonus",
  referral: "Referral earnings",
  reversal: "Reversal",
  adjustment: "Adjustment",
  payout: "Payout",
  returned: "Payout returned",
}
const PAYOUT_STATUS: Record<string, string> = { pending: "Being sent", approved: "Being sent", processing: "Being sent", completed: "Paid", rejected: "Returned", cancelled: "Cancelled", failed: "Failed" }
function statusText(e: LedgerEntry) {
  if (e.kind === "review") return "In review, not in balance yet"
  if (e.kind === "payout") return PAYOUT_STATUS[e.status ?? ""] ?? "Being sent"
  return e.amount < 0 ? "Debited" : "Credited"
}

/** The ledger as a CSV statement (up to 5,000 lines, the filter and search as on screen). */
export async function GET(req: NextRequest) {
  const session = await getRequestSession()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const a = ((await db.execute(sql`select "id", "visibleAffId" from "affiliate" where "userId" = ${session.user.id} limit 1`)) as { rows?: { id: number; visibleAffId: string | null }[] }).rows?.[0]
  if (!a) return NextResponse.json({ error: "No publisher account" }, { status: 404 })
  const p = req.nextUrl.searchParams
  const f = p.get("filter") as LedgerFilter | null
  const filter = LEDGER_FILTERS.some((x) => x.key === f) ? (f as LedgerFilter) : "all"
  const pr = p.get("period") as LedgerPeriod | null
  const period = LEDGER_PERIODS.some((x) => x.key === pr) ? (pr as LedgerPeriod) : "all"
  const { entries } = await loadLedger(Number(a.id), { filter, period, q: p.get("q") ?? "", limit: 5000 })
  const lines = [["Date (India time)", "Type", "Description", "Details", "Status", "Amount (USD)", "Balance after (USD)"].map(cell).join(",")]
  for (const e of entries) {
    const when = new Date(e.at).toLocaleString("en-CA", { timeZone: PAYOUT_TZ, hour12: false }).replace(",", "")
    lines.push([when, TYPE[e.kind], e.title, e.detail, statusText(e), exact(e.amount), e.counts ? e.balanceAfter.toFixed(2) : ""].map(cell).join(","))
  }
  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="offerzoro-statement-${a.visibleAffId ?? a.id}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
