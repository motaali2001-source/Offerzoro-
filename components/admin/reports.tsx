"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { ArrowDownRight, ArrowUpRight, BarChart3, Download, Loader2 } from "lucide-react"
import { getReport, type Report } from "@/app/actions/reports"
import type { BreakdownRow } from "@/lib/admin/money"
import { MoneyChart } from "@/components/admin/money-chart"
import { OfferIcon } from "@/components/home/offer-icon"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, Panel, Shimmer, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

type Tab = "offer" | "publisher" | "country"
type SortKey = "revenue" | "earnings" | "margin" | "conversions" | "clicks" | "cr" | "epc"

const PRESETS = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
]

const pct = (v: number | null) => (v === null ? "—" : v === 0 ? "0%" : `${(v * 100).toFixed(v >= 0.1 ? 1 : 2)}%`)
const epc = (v: number | null) => (v === null ? "—" : formatMoney(v))

function Change({ now, before }: { now: number; before: number }) {
  if (before <= 0) return <span>{now > 0 ? "New in this period" : "Nothing before"}</span>
  const p = Math.round(((now - before) / before) * 100)
  if (p === 0) return <span>Same as the period before</span>
  return (
    <span className={cn("inline-flex items-center gap-0.5", p > 0 ? "text-[#047857]" : "text-[#C2272D]")}>
      {p > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {Math.abs(p)}% vs the period before
    </span>
  )
}

function csv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => (typeof c === "string" && /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : String(c))).join(",")).join("\n")
}

export function AdminReports() {
  const [days, setDays] = useState<number | null>(7)
  const [custom, setCustom] = useState({ start: "", end: "" })
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, start] = useTransition()
  const [tab, setTab] = useState<Tab>("offer")
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "revenue", desc: true })

  const load = (input: { days?: number; start?: string; end?: string }) =>
    start(async () => {
      try {
        setError(null)
        setReport(await getReport(input))
      } catch {
        setError("Couldn't load the report. Please try again.")
      }
    })

  useEffect(() => {
    load({ days: 7 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = useMemo(() => {
    if (!report) return []
    const list = tab === "offer" ? report.byOffer : tab === "publisher" ? report.byPublisher : report.byCountry
    const val = (r: BreakdownRow) => (r[sort.key] ?? -1) as number
    return [...list].sort((a, b) => (sort.desc ? val(b) - val(a) : val(a) - val(b)))
  }, [report, tab, sort])

  const exportCsv = () => {
    if (!report) return
    const head = [tab === "offer" ? "Offer" : tab === "publisher" ? "Publisher" : "Country", "Clicks", "Approved conversions", "Conversion rate %", "Revenue", "Publisher earnings", "Margin", "EPC", "Pending earnings", "Reversed"]
    const body = rows.map((r) => [r.label, r.clicks, r.conversions, r.cr === null ? "" : (r.cr * 100).toFixed(2), r.revenue.toFixed(2), r.earnings.toFixed(2), r.margin.toFixed(2), r.epc === null ? "" : r.epc.toFixed(4), r.pending.toFixed(2), r.reversed])
    const daily = [["Day", "Clicks", "Approved conversions", "Revenue", "Publisher earnings", "Margin", "Pending revenue"], ...report.daily.map((d) => [d.day, d.clicks, d.conversions, d.revenue.toFixed(2), d.earnings.toFixed(2), d.margin.toFixed(2), d.pendingRevenue.toFixed(2)])]
    const blob = new Blob([`${csv([head, ...body])}\n\n${csv(daily)}\n`], { type: "text/csv" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `offerzoro-report-${tab}-${report.range.start}-to-${report.range.end}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const t = report?.totals
  const p = report?.previous
  const cr = t && t.clicks > 0 ? t.approved.conversions / t.clicks : null
  const ePerClick = t && t.clicks > 0 ? t.approved.revenue / t.clicks : null
  const marginPct = t && t.approved.revenue > 0 ? Math.round((t.approved.margin / t.approved.revenue) * 100) : 0

  const SortHead = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <th className={cn("px-3 py-2.5 text-right font-medium", className)}>
      <button
        type="button"
        onClick={() => setSort((s) => ({ key: k, desc: s.key === k ? !s.desc : true }))}
        className={cn("inline-flex items-center gap-1 hover:text-[#0F1222]", sort.key === k && "text-[#0F1222]")}
      >
        {children}
        {sort.key === k && <span aria-hidden="true">{sort.desc ? "↓" : "↑"}</span>}
      </button>
    </th>
  )

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Overview"
        icon={BarChart3}
        title="Reports"
        description="Money and traffic for any period, by offer, publisher or country. Money counts approved conversions only; days are UTC."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!report || loading}>
            <Download /> Export CSV
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-[#E4E7EE] bg-white p-0.5">
          {PRESETS.map((pr) => (
            <button
              key={pr.days}
              type="button"
              onClick={() => {
                setDays(pr.days)
                load({ days: pr.days })
              }}
              className={cn(
                "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                days === pr.days ? "bg-[#0F1222] text-white" : "text-[#5F6479] hover:text-[#0F1222]",
              )}
            >
              {pr.label}
            </button>
          ))}
        </div>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!custom.start || !custom.end) return
            setDays(null)
            load({ start: custom.start, end: custom.end })
          }}
        >
          <Input type="date" aria-label="From" value={custom.start} onChange={(e) => setCustom((c) => ({ ...c, start: e.target.value }))} className="h-9 w-[150px]" />
          <span className="text-[13px] text-[#8A8FA3]">to</span>
          <Input type="date" aria-label="To" value={custom.end} onChange={(e) => setCustom((c) => ({ ...c, end: e.target.value }))} className="h-9 w-[150px]" />
          <Button type="submit" variant="outline" size="sm" disabled={!custom.start || !custom.end}>
            Apply
          </Button>
        </form>
        {loading && <Loader2 className="h-4 w-4 animate-spin text-[#8A8FA3]" aria-label="Loading" />}
        {report && (
          <span className="ml-auto text-[12.5px] text-[#5F6479]">
            {report.range.start === report.range.end ? report.range.start : `${report.range.start} → ${report.range.end}`}
          </span>
        )}
      </div>

      {error && <p className="rounded-lg border border-[#F6C9CB] bg-[#FDECEC] px-4 py-3 text-[13.5px] text-[#C2272D]">{error}</p>}

      {!report || !t || !p ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Shimmer key={i} className="h-[104px] rounded-xl" />
          ))}
        </div>
      ) : (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
          <StatGrid>
            <StatTile tone="violet" label="Revenue" value={formatMoney(t.approved.revenue)} hint={<Change now={t.approved.revenue} before={p.approved.revenue} />} highlight />
            <StatTile tone="violet" label="Publisher earnings" value={formatMoney(t.approved.earnings)} hint="Paid to publishers for these conversions" />
            <StatTile tone="green" label="Your margin" value={formatMoney(t.approved.margin)} hint={`${marginPct}% of revenue`} />
            <StatTile tone="sky" label="Paid out" value={formatMoney(t.paidOut.amount)} hint={`${t.paidOut.count} payout${t.paidOut.count === 1 ? "" : "s"} completed`} />
          </StatGrid>
          <StatGrid>
            <StatTile tone="amber" label="Clicks" value={t.clicks.toLocaleString("en-US")} hint="Tracking links + offerwalls" />
            <StatTile tone="green" label="Approved conversions" value={t.approved.conversions.toLocaleString("en-US")} hint={<Change now={t.approved.conversions} before={p.approved.conversions} />} />
            <StatTile tone="sky" label="Conversion rate" value={pct(cr)} hint="Approved conversions per click" />
            <StatTile tone="violet" label="EPC" value={epc(ePerClick)} hint="Revenue per click" />
          </StatGrid>

          <div className="flex flex-wrap gap-2 text-[13px]">
            <span className="rounded-full bg-[#FEF5E2] px-3 py-1 text-[#9A5B00]">
              Pending: {t.pending.conversions} · {formatMoney(t.pending.revenue)} revenue
            </span>
            <span className="rounded-full bg-[#FDECEC] px-3 py-1 text-[#C2272D]">
              Reversed by network: {t.reversed.conversions} · {formatMoney(t.reversed.revenue)}
            </span>
            <span className="rounded-full bg-[#F2F3F7] px-3 py-1 text-[#5F6479]">Rejected: {t.rejected.conversions}</span>
          </div>

          <Panel title="Revenue by day" description="Each bar is that day's revenue: what publishers earned plus your margin.">
            <MoneyChart days={report.daily} height={240} />
          </Panel>

          <Panel
            title="Breakdown"
            description="Click a column to sort."
            action={
              <div className="flex rounded-lg border border-[#E4E7EE] bg-white p-0.5" role="tablist" aria-label="Breakdown">
                {(
                  [
                    ["offer", "By offer"],
                    ["publisher", "By publisher"],
                    ["country", "By country"],
                  ] as [Tab, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={cn("rounded-md px-3 py-1.5 text-[13px] font-medium", tab === k ? "bg-[#0F1222] text-white" : "text-[#5F6479] hover:text-[#0F1222]")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
            bodyClassName="px-0 pb-0"
          >
            {rows.length === 0 ? (
              <EmptyState icon={BarChart3} title="Nothing in this period" description="Clicks and conversions show up here as they happen." className="py-10" />
            ) : (
              <div className="overflow-x-auto border-t border-[#EEF0F4]">
                <table className="w-full min-w-[860px] text-[13.5px]">
                  <thead className="bg-[#F9FAFB] text-[12px] text-[#5F6479]">
                    <tr>
                      <th className="px-5 py-2.5 text-left font-medium">{tab === "offer" ? "Offer" : tab === "publisher" ? "Publisher" : "Country"}</th>
                      <SortHead k="clicks">Clicks</SortHead>
                      <SortHead k="conversions">Conv.</SortHead>
                      <SortHead k="cr">CR</SortHead>
                      <SortHead k="revenue">Revenue</SortHead>
                      <SortHead k="earnings">Publisher</SortHead>
                      <SortHead k="margin">Margin</SortHead>
                      <SortHead k="epc" className="pr-5">
                        EPC
                      </SortHead>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {rows.map((r) => {
                      const href = tab === "offer" ? `/dashboard/offers/${r.key}` : tab === "publisher" ? `/dashboard/affiliates/${r.key}` : null
                      const name = (
                        <span className="flex min-w-0 items-center gap-2.5">
                          {tab === "offer" && <OfferIcon src={r.image} name={r.label} className="h-7 w-7 shrink-0 rounded-md text-[11px]" />}
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-[#0F1222]">{r.label}</span>
                            {(r.sub || r.pending > 0 || r.reversed > 0) && (
                              <span className="block truncate text-[12px] text-[#8A8FA3]">
                                {[r.sub, r.pending > 0 ? `${formatMoney(r.pending)} pending` : null, r.reversed > 0 ? `${r.reversed} reversed` : null].filter(Boolean).join(" · ")}
                              </span>
                            )}
                          </span>
                        </span>
                      )
                      return (
                        <tr key={r.key} className="hover:bg-[#F9FAFB]">
                          <td className="max-w-[320px] px-5 py-2.5">
                            {href && /^\d+$/.test(r.key) ? (
                              <Link href={href} className="hover:text-[#4C2EE6]">
                                {name}
                              </Link>
                            ) : (
                              name
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{r.clicks.toLocaleString("en-US")}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{r.conversions.toLocaleString("en-US")}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{pct(r.cr)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#0F1222]">{formatMoney(r.revenue)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(r.earnings)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[#047857]">{formatMoney(r.margin)}</td>
                          <td className="px-3 py-2.5 pr-5 text-right tabular-nums">{epc(r.epc)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  )
}
