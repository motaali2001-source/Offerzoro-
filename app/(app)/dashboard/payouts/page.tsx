import Link from "next/link"
import { Search, Wallet } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { HeroStat, HeroStats, Panel, EmptyState } from "@/components/shared/ui-kit"
import { ExportHistory, HoldsPanel, MethodBadge, PayoutQueue, RunButtons, RunsPanel } from "@/components/admin/payouts-console"
import { PayoutSettingsForm } from "@/components/admin/payout-settings-form"
import { getPayoutHistory, getPayoutsBoard } from "@/app/actions/payouts-admin"
import { can, requireArea } from "@/lib/ops/access"
import { formatRunDate } from "@/lib/payouts/config"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—")

const STATUS: Record<string, string> = {
  completed: "bg-[#E7F8F1] text-[#047857]",
  rejected: "bg-[#FDECEC] text-[#C2272D]",
  cancelled: "bg-[#F2F3F7] text-[#5F6479]",
  failed: "bg-[#FDECEC] text-[#C2272D]",
}

export default async function PayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; status?: string; run?: string; method?: string; from?: string; to?: string; min?: string }>
}) {
  const me = await requireArea("payouts")
  const { tab = "queue", q, status, run, method, from, to, min } = await searchParams
  const board = await getPayoutsBoard()
  const history = tab === "history" ? await getPayoutHistory({ q, status, method, from, to, min }) : null
  const filtered = Boolean(q || status || method || from || to || min)
  const s = board.settings
  const tabs = [
    ["queue", `To pay${board.queue.length ? ` (${board.queue.length})` : ""}`],
    ["history", "History"],
    ["settings", "Schedule & methods"],
    ["holds", `Holds${board.holds.length ? ` (${board.holds.length})` : ""}`],
    ["invoices", "Invoices"],
  ] as const

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Money"
        icon={Wallet}
        title="Payouts"
        description={`${board.scheduleLabel} (India time), for earnings older than ${s.holdDays} days. ${s.autoCreate ? `Next payouts are created automatically on ${formatRunDate(board.nextRun)}.` : "Automatic payouts are off: create them with Run."}`}
        actions={<RunButtons board={board} autoOpen={run === "1"} />}
      >
        <HeroStats>
          <HeroStat label="To pay now" value={money(board.stats.toPay.net)} hint={`${board.stats.toPay.count} payout${board.stats.toPay.count === 1 ? "" : "s"} waiting`} tone={board.stats.toPay.count ? "warn" : undefined} />
          <HeroStat label={`Next run · ${formatRunDate(board.nextRun)}`} value={money(board.stats.estimate.total)} hint={`About ${board.stats.estimate.count} publisher${board.stats.estimate.count === 1 ? "" : "s"} if it ran now`} />
          <HeroStat label="Paid this month" value={money(board.stats.paidThisMonth.amount)} hint={`${board.stats.paidThisMonth.count} payout${board.stats.paidThisMonth.count === 1 ? "" : "s"}`} tone="good" />
          <HeroStat label="Owed to publishers" value={money(board.stats.owed)} hint="Balances not paid out yet" />
        </HeroStats>
      </PageHeader>

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-[#E6E8EF] bg-white p-1" aria-label="Payout sections">
        {tabs.map(([key, label]) => (
          <Link
            key={key}
            href={key === "invoices" ? "/dashboard/invoices" : `/dashboard/payouts${key === "queue" ? "" : `?tab=${key}`}`}
            className={cn(
              "whitespace-nowrap rounded-lg px-3.5 py-2 text-[13.5px] font-medium transition-colors",
              tab === key ? "bg-[#0F1222] text-white" : "text-[#3D4152] hover:bg-[#F4F5F8]",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "queue" && (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <PayoutQueue board={board} />
          <RunsPanel board={board} />
        </div>
      )}

      {tab === "settings" && <PayoutSettingsForm initial={s} canEdit={board.canManage} />}

      {tab === "holds" && <HoldsPanel board={board} canHold={can(me.team, "publishers.hold")} />}

      {tab === "history" && history && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Paid", money(history.totals.net), `${history.totals.count} payout${history.totals.count === 1 ? "" : "s"} · ${history.totals.publishers} publisher${history.totals.publishers === 1 ? "" : "s"}`],
              ["Before fees", money(history.totals.gross), `${money(history.totals.fees)} in fees`],
              ["Average payout", money(history.totals.count ? history.totals.net / history.totals.count : 0), filtered ? "For these filters" : "Last 500 settled"],
              ["Rejected or failed", history.totals.rejected.toLocaleString("en-US"), "Money went back to balances"],
            ].map(([label, value, hint]) => (
              <div key={label} className="rounded-xl border border-[#E6E8EF] bg-white px-4 py-3.5">
                <p className="text-[13px] font-medium text-[#5F6479]">{label}</p>
                <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] tabular-nums text-[#0F1222]">{value}</p>
                <p className="mt-0.5 text-[12.5px] text-[#8A8FA3]">{hint}</p>
              </div>
            ))}
          </div>
          {history.byMethod.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {history.byMethod.map((m) => (
                <span key={m.method} className="rounded-full border border-[#E6E8EF] bg-white px-3 py-1 text-[12.5px] text-[#3D4152]">
                  <span className="font-semibold text-[#0F1222]">{m.method}</span> · {money(m.net)} · {m.count}
                </span>
              ))}
            </div>
          )}
          <Panel title="Payout history" description="Paid and rejected payouts, newest first." action={<ExportHistory rows={history.rows} />} bodyClassName="px-0 pb-1">
            <form className="flex flex-wrap gap-2 px-5 pb-4" action="/dashboard/payouts">
              <input type="hidden" name="tab" value="history" />
              <select name="status" defaultValue={status ?? ""} className="h-9 rounded-lg border border-[#E4E7EE] bg-white px-2.5 text-[13px]" aria-label="Status">
                <option value="">Paid and rejected</option>
                <option value="completed">Paid</option>
                <option value="rejected">Rejected</option>
                <option value="failed">Failed</option>
              </select>
              <select name="method" defaultValue={method ?? ""} className="h-9 rounded-lg border border-[#E4E7EE] bg-white px-2.5 text-[13px]" aria-label="Method">
                <option value="">All methods</option>
                <option value="paypal">PayPal</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank transfer</option>
                <option value="usdt">USDT</option>
              </select>
              <label className="flex items-center gap-1.5 text-[12.5px] text-[#5F6479]">
                From
                <input type="date" name="from" defaultValue={from} className="h-9 rounded-lg border border-[#E4E7EE] bg-white px-2 text-[13px]" />
              </label>
              <label className="flex items-center gap-1.5 text-[12.5px] text-[#5F6479]">
                to
                <input type="date" name="to" defaultValue={to} className="h-9 rounded-lg border border-[#E4E7EE] bg-white px-2 text-[13px]" />
              </label>
              <input name="min" defaultValue={min} inputMode="decimal" placeholder="Min $" className="h-9 w-20 rounded-lg border border-[#E4E7EE] bg-white px-2.5 text-[13px] outline-none focus:border-[#5B3DF5]" aria-label="Minimum amount" />
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#8A8FA3]" />
                <input name="q" defaultValue={q} placeholder="Publisher, email, ID, reference" className="h-9 w-56 rounded-lg border border-[#E4E7EE] bg-white pl-8 pr-3 text-[13px] outline-none focus:border-[#5B3DF5]" />
              </div>
              <button className="h-9 rounded-lg bg-[#0F1222] px-3.5 text-[13px] font-medium text-white">Apply</button>
              {filtered && (
                <Link href="/dashboard/payouts?tab=history" className="inline-flex h-9 items-center px-2 text-[13px] font-medium text-[#5F6479] hover:text-[#0F1222]">
                  Clear
                </Link>
              )}
            </form>
            {history.rows.length === 0 ? (
              <EmptyState icon={Wallet} title="No payouts found" description={filtered ? "Try other filters." : "Paid and rejected payouts show up here."} />
            ) : (
              <div className="relative overflow-x-auto border-t border-[#EEF0F4]">
                <table className="w-full min-w-[900px] text-[13.5px]">
                  <thead>
                    <tr className="text-left text-[12px] text-[#8A8FA3]">
                      <th className="px-5 py-2 font-medium">Publisher</th>
                      <th className="px-3 py-2 font-medium">Sent to</th>
                      <th className="px-3 py-2 text-right font-medium">Amount</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Reference / reason</th>
                      <th className="px-3 py-2 font-medium">Invoices</th>
                      <th className="px-5 py-2 text-right font-medium">Settled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {history.rows.map((h) => (
                      <tr key={h.id} className="hover:bg-[#F9FAFB]">
                        <td className="px-5 py-2.5">
                          <Link href={`/dashboard/affiliates/${h.affiliateId}`} className="font-medium text-[#0F1222] hover:text-[#4C2EE6]">
                            {h.publisher}
                          </Link>
                          <span className="block text-[11.5px] text-[#8A8FA3]">#{h.id} · created {day(h.createdAt)}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <MethodBadge method={h.methodKey} label={h.method} />
                          <span className="mt-0.5 block max-w-[200px] truncate font-mono text-[11.5px] text-[#5F6479]">{h.destination}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {money(h.amount - h.fee)}
                          {h.fee > 0 && <span className="block text-[11.5px] font-normal text-[#8A8FA3]">fee {money(h.fee)}</span>}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium capitalize", STATUS[h.status] ?? STATUS.cancelled)}>{h.status === "completed" ? "Paid" : h.status}</span>
                          {h.paidBy && <span className="mt-0.5 block text-[11.5px] text-[#8A8FA3]">by {h.paidBy}</span>}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-2.5 font-mono text-[12px] text-[#5F6479]" title={h.reason ?? h.reference ?? ""}>
                          {h.status === "rejected" ? h.reason ?? "—" : h.reference ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-[12px]">
                          {h.invoices.length ? (
                            <Link href={`/dashboard/invoices?q=${encodeURIComponent(h.invoices[0])}`} className="font-mono text-[#4C2EE6] hover:underline">
                              {h.invoices[0]}
                              {h.invoices.length > 1 ? ` +${h.invoices.length - 1}` : ""}
                            </Link>
                          ) : (
                            <span className="text-[#8A8FA3]">—</span>
                          )}
                        </td>
                        <td className="px-5 py-2.5 text-right text-[#5F6479]">
                          {day(h.processedAt)}
                          {h.status === "completed" && (
                            <Link href={`/receipt/payout/${h.id}`} target="_blank" className="block text-[11.5px] font-medium text-[#4C2EE6] hover:underline">
                              Receipt
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}
