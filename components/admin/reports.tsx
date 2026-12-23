"use client"

import { Outcomes } from "@/components/shared/outcomes"
import { useEffect, useMemo, useState, useRef, useTransition } from "react"
import { networkName } from "@/lib/networks/labels"
import Link from "next/link"
import { ArrowDownRight, ArrowUpRight, BarChart3, Download, Filter, ListFilter, Loader2, X } from "lucide-react"
import { getReport, type Report, type ReportFilter } from "@/app/actions/reports"
import type { BreakdownRow } from "@/lib/admin/money"
import { MoneyChart } from "@/components/admin/money-chart"
import { OfferIcon } from "@/components/home/offer-icon"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, Panel, Shimmer, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

type Tab = "offer" | "publisher" | "country" | "network" | "day"
type SortKey = "revenue" | "earnings" | "margin" | "conversions" | "clicks" | "cr" | "epc" | "reversed"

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
    <span className={cn("inline-flex items-center gap-0.5", p > 0 ? "text-[#4BE3B0]" : "text-[#FF8A80]")}>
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

  const [period, setPeriod] = useState<{ days?: number; start?: string; end?: string }>({ days: 7 })
  const [filter, setFilter] = useState<ReportFilter>({})

  const request = useRef(0)
  const load = (input: { days?: number; start?: string; end?: string }, f: ReportFilter = filter) =>
    start(async () => {
      const id = ++request.current
      try {
        setError(null)
        const next = await getReport({ ...input, ...f })
        if (id !== request.current) return
        setPeriod(input)
        setFilter(f)
        setReport(next)
        setDays(input.days ?? null)
      } catch {
        if (id !== request.current) return
        setError("Couldn't load the report. Please try again.")
      }
    })
  const refilter = (patch: Partial<ReportFilter>) => load(period, { ...filter, ...patch })

  useEffect(() => {
    load({ days: 7 }, {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = useMemo(() => {
    if (!report) return []
    const list: BreakdownRow[] =
      tab === "offer"
        ? report.byOffer
        : tab === "publisher"
          ? report.byPublisher
          : tab === "country"
            ? report.byCountry
            : tab === "network"
              ? report.byNetwork
              : report.daily.map((d) => ({
                  key: d.day,
                  label: new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }),
                  sub: null,
                  image: null,
                  clicks: d.clicks,
                  conversions: d.conversions,
                  revenue: d.revenue,
                  earnings: d.earnings,
                  margin: d.margin,
                  pending: d.pendingEarnings,
                  reversed: d.chargebacks,
                  cr: d.clicks > 0 ? d.conversions / d.clicks : null,
                  epc: d.clicks > 0 ? d.revenue / d.clicks : null,
                }))
    const val = (r: BreakdownRow) => (r[sort.key] ?? -1) as number
    return [...list].sort((a, b) => (sort.desc ? val(b) - val(a) : val(a) - val(b)))
  }, [report, tab, sort])

  const region = useMemo(() => new Intl.DisplayNames(["en"], { type: "region" }), [])
  const countryLabel = (c: string) => {
    if (c === "??") return "Unknown"
    try {
      return region.of(c) ?? c
    } catch {
      return c
    }
  }
  const networkLabel = (n: string) => networkName(n)
  const activeFilters = [
    filter.affiliateId ? { key: "affiliateId" as const, label: `Publisher: ${report?.options.publishers.find((p) => p.id === filter.affiliateId)?.name ?? `#${filter.affiliateId}`}` } : null,
    filter.offerId ? { key: "offerId" as const, label: `Offer: ${report?.options.offers.find((o) => o.id === filter.offerId)?.name ?? `#${filter.offerId}`}` } : null,
    filter.country ? { key: "country" as const, label: `Country: ${countryLabel(filter.country)}` } : null,
    filter.network ? { key: "network" as const, label: `Network: ${networkLabel(filter.network)}` } : null,
  ].filter(Boolean) as { key: keyof ReportFilter; label: string }[]
  const drill = (r: BreakdownRow) =>
    tab === "offer" && /^\d+$/.test(r.key)
      ? { offerId: Number(r.key) }
      : tab === "publisher" && /^\d+$/.test(r.key)
        ? { affiliateId: Number(r.key) }
        : tab === "country"
          ? { country: r.key }
          : tab === "network"
            ? { network: r.key }
            : null
  const conversionsHref = (r: BreakdownRow, status = "approved") => {
    const q = new URLSearchParams({ status, from: report?.range.start ?? "", to: report?.range.end ?? "" })
    if (filter.affiliateId) q.set("publisher", String(filter.affiliateId))
    if (filter.offerId) q.set("offer", String(filter.offerId))
    if (filter.country && filter.country !== "??") q.set("country", filter.country)
    if (filter.network) q.set("network", filter.network)
    if (tab === "offer" && /^\d+$/.test(r.key)) q.set("offer", r.key)
    if (tab === "publisher" && /^\d+$/.test(r.key)) q.set("publisher", r.key)
    if (tab === "country" && r.key !== "??") q.set("country", r.key)
    if (tab === "network") q.set("network", r.key)
    if (tab === "day") {
      q.set("from", r.key)
      q.set("to", r.key)
    }
    return `/dashboard/conversions?${q.toString()}`
  }

  const exportCsv = () => {
    if (!report) return
    const head = [tab === "offer" ? "Offer" : tab === "publisher" ? "Publisher" : tab === "country" ? "Country" : tab === "network" ? "Network" : "Day", "Clicks", "Approved conversions", "Conversion rate %", "Revenue", "Publisher earnings", "Margin", "EPC", "Pending earnings", "Chargebacks"]
    const body = rows.map((r) => [r.label, r.clicks, r.conversions, r.cr === null ? "" : (r.cr * 100).toFixed(2), r.revenue.toFixed(2), r.earnings.toFixed(2), r.margin.toFixed(2), r.epc === null ? "" : r.epc.toFixed(4), r.pending.toFixed(2), r.reversed])
    const daily = [["Day", "Clicks", "Approved conversions", "Revenue", "Publisher earnings", "Margin", "Pending revenue", "Pending earnings", "Chargebacks"], ...report.daily.map((d) => [d.day, d.clicks, d.conversions, d.revenue.toFixed(2), d.earnings.toFixed(2), d.margin.toFixed(2), d.pendingRevenue.toFixed(2), d.pendingEarnings.toFixed(2), d.chargebacks])]
    const blob = new Blob([`${csv([head, ...body])}\n\n${csv(daily)}\n`], { type: "text/csv" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    const scope = activeFilters.map((f) => f.label.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()).join("_")
    a.download = `offerzoro-report-${tab}${scope ? `-${scope}` : ""}-${report.range.start}-to-${report.range.end}.csv`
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
        className={cn("inline-flex items-center gap-1 hover:text-[#ECEBF5]", sort.key === k && "text-[#ECEBF5]")}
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
        title="Performance reports"
        description="Revenue and earnings include approved conversions. All dates are UTC."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!report || loading}>
            <Download /> Export CSV
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="oz-switch">
          {PRESETS.map((pr) => (
            <button
              key={pr.days} aria-pressed={days === pr.days}
              type="button"
              onClick={() => {
                load({ days: pr.days })
              }}
              className={cn(
                "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                days === pr.days ? "bg-[#8B6CFF] text-white" : "text-[#A3A1B5] hover:text-[#ECEBF5]",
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
            if (!custom.start || !custom.end || custom.start > custom.end) return
            load({ start: custom.start, end: custom.end })
          }}
        >
          <Input type="date" aria-label="From" value={custom.start} onChange={(e) => setCustom((c) => ({ ...c, start: e.target.value }))} className="h-9 w-[150px]" />
          <span className="text-[13px] text-[#8A889C]">to</span>
          <Input type="date" aria-label="To" value={custom.end} onChange={(e) => setCustom((c) => ({ ...c, end: e.target.value }))} className="h-9 w-[150px]" />
          <Button type="submit" variant="outline" size="sm" disabled={!custom.start || !custom.end || custom.start > custom.end}>
            Apply
          </Button>
        </form>
        {loading && <Loader2 className="h-4 w-4 animate-spin text-[#8A889C]" aria-label="Loading" />}
        {report && (
          <span className="ml-auto text-[12.5px] text-[#A3A1B5]">
            {report.range.start === report.range.end ? report.range.start : `${report.range.start} → ${report.range.end}`}
          </span>
        )}
      </div>

      {report && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0C0C12] p-2.5">
          <span className="flex items-center gap-1.5 pl-1 text-[12.5px] font-medium text-[#A3A1B5]">
            <ListFilter className="h-4 w-4" /> Filter
          </span>
          {[
            {
              label: "Publisher",
              value: filter.affiliateId ? String(filter.affiliateId) : "",
              onChange: (v: string) => refilter({ affiliateId: v ? Number(v) : null }),
              options: [["", "All publishers"], ...report.options.publishers.map((p) => [String(p.id), p.name])],
            },
            {
              label: "Offer",
              value: filter.offerId ? String(filter.offerId) : "",
              onChange: (v: string) => refilter({ offerId: v ? Number(v) : null }),
              options: [["", "All offers"], ...report.options.offers.map((o) => [String(o.id), `#${o.id} ${o.name}`])],
            },
            {
              label: "Country",
              value: filter.country ?? "",
              onChange: (v: string) => refilter({ country: v || null }),
              options: [
                ["", "All countries"],
                ...(filter.country && !report.byCountry.some((c) => c.key === filter.country) ? [[filter.country, countryLabel(filter.country)]] : []),
                ...report.byCountry.map((c) => [c.key, countryLabel(c.key)]),
              ],
            },
            {
              label: "Network",
              value: filter.network ?? "",
              onChange: (v: string) => refilter({ network: v || null }),
              options: [["", "All networks"], ...report.options.networks.map((n) => [n, networkLabel(n)])],
            },
          ].map((f) => (
            <select
              key={f.label}
              aria-label={f.label}
              value={f.value}
              onChange={(e) => f.onChange(e.target.value)}
              disabled={loading}
              className={cn("h-9 max-w-[220px] rounded-lg border bg-[#0C0C12] px-2.5 text-[13px]", f.value ? "border-[#8B6CFF] font-medium text-[#CBC0FF]" : "border-white/[0.1] text-[#CFCDE0]")}
            >
              {f.options.map(([v, l]) => (
                <option key={v || "all"} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ))}
          {activeFilters.length > 0 && (
            <button type="button" onClick={() => load(period, {})} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[#A3A1B5] hover:bg-white/[0.04] hover:text-[#ECEBF5]">
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          )}
        </div>
      )}

      {error && <p className="rounded-lg border border-[#FF8A80]/30 bg-[#FF8A80]/[0.12] px-4 py-3 text-[13.5px] text-[#FF8A80]">{error}</p>}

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
            <StatTile tone="violet" label="Publisher earnings" value={formatMoney(t.approved.earnings)} hint={<Change now={t.approved.earnings} before={p.approved.earnings} />} />
            <StatTile tone="green" label="Your margin" value={formatMoney(t.approved.margin)} hint={`${marginPct}% of revenue · was ${formatMoney(p.approved.margin)}`} />
            <StatTile tone="sky" label="Paid out" value={formatMoney(t.paidOut.amount)} hint={filter.offerId || filter.country || filter.network ? "All payouts: they aren't split by offer, country or network" : `${t.paidOut.count} payout${t.paidOut.count === 1 ? "" : "s"} completed`} />
          </StatGrid>
          <StatGrid>
            <StatTile tone="amber" label="Clicks" value={t.clicks.toLocaleString("en-US")} hint={<Change now={t.clicks} before={p.clicks} />} />
            <StatTile tone="green" label="Approved conversions" value={t.approved.conversions.toLocaleString("en-US")} hint={<Change now={t.approved.conversions} before={p.approved.conversions} />} />
            <StatTile tone="sky" label="Conversion rate" value={pct(cr)} hint={`Was ${pct(p.clicks > 0 ? p.approved.conversions / p.clicks : null)} the period before`} />
            <StatTile tone="violet" label="EPC" value={epc(ePerClick)} hint={`Was ${epc(p.clicks > 0 ? p.approved.revenue / p.clicks : null)} the period before`} />
          </StatGrid>

          <Outcomes amountLabel="Revenue" scope={`${report.range.start} to ${report.range.end} UTC`} rows={[
            { status: "approved", count: t.approved.conversions, payout: t.approved.revenue },
            { status: "pending", count: t.pending.conversions, payout: t.pending.revenue },
            { status: "chargeback", count: t.reversed.conversions, payout: t.reversed.revenue },
            { status: "rejected", count: t.rejected.conversions },
          ]} />
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-oz-muted">Chargebacks ÷ (approved + chargebacks) <b className="text-oz-ink">
              {t.approved.conversions + t.reversed.conversions > 0 ? `${((t.reversed.conversions / (t.approved.conversions + t.reversed.conversions)) * 100).toFixed(1)}%` : "—"}
            </b></span>
            {activeFilters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => refilter({ [f.key]: null })}
                className="inline-flex items-center gap-1 rounded-full bg-[#8B6CFF]/[0.12] px-3 py-1 font-medium text-[#CBC0FF] hover:bg-[#8B6CFF]/[0.16]"
                aria-label={`Remove ${f.label}`}
              >
                {f.label} <X className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          <Panel title="Revenue by day" description="Each bar shows publisher earnings and your margin.">
            <MoneyChart days={report.daily} height={240} />
          </Panel>

          <Panel
            title="Breakdown"
            description="Click a column to sort. Use the filter button on a row to see only that."
            action={
              <div className="oz-switch" role="tablist" aria-label="Breakdown">
                {(
                  [
                    ["offer", "By offer"],
                    ["publisher", "By publisher"],
                    ["country", "By country"],
                    ["network", "By network"],
                    ["day", "By day"],
                  ] as [Tab, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={cn("shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium", tab === k ? "bg-[#8B6CFF] text-white" : "text-[#A3A1B5] hover:text-[#ECEBF5]")}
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
              <div className="overflow-x-auto border-t border-white/[0.08]">
                <table className="oz-report-table w-full min-w-[950px] text-[13.5px]">
                  <thead className="bg-white/[0.025] text-[12px] text-[#A3A1B5]">
                    <tr>
                      <th className="px-5 py-2.5 text-left font-medium">{tab === "offer" ? "Offer" : tab === "publisher" ? "Publisher" : tab === "country" ? "Country" : tab === "network" ? "Network" : "Day"}</th>
                      <SortHead k="clicks">Clicks</SortHead>
                      <SortHead k="conversions">Approved</SortHead>
                      <SortHead k="reversed">Chargebacks</SortHead>
                      <SortHead k="cr">CR</SortHead>
                      <SortHead k="revenue">Revenue</SortHead>
                      <SortHead k="earnings">Publisher</SortHead>
                      <SortHead k="margin">Margin</SortHead>
                      <SortHead k="epc">EPC</SortHead>
                      <th className="w-20 px-5 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {rows.map((r) => {
                      const href = tab === "offer" ? `/dashboard/offers/${r.key}` : tab === "publisher" ? `/dashboard/affiliates/${r.key}` : null
                      const name = (
                        <span className="flex min-w-0 items-center gap-2.5">
                          {tab === "offer" && <OfferIcon src={r.image} name={r.label} className="h-7 w-7 shrink-0 rounded-md text-[11px]" />}
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-[#ECEBF5]">{r.label}</span>
                            {(r.sub || r.pending > 0) && (
                              <span className="block truncate text-[12px] text-[#8A889C]">
                                {[r.sub, r.pending > 0 ? `${formatMoney(r.pending)} pending` : null].filter(Boolean).join(" · ")}
                              </span>
                            )}
                          </span>
                        </span>
                      )
                      return (
                        <tr key={r.key} className="hover:bg-white/[0.025]">
                          <td className="max-w-[320px] px-5 py-2.5">
                            {href && /^\d+$/.test(r.key) ? (
                              <Link href={href} className="hover:text-[#B9A9FF]">
                                {name}
                              </Link>
                            ) : (
                              name
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{r.clicks.toLocaleString("en-US")}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{r.conversions.toLocaleString("en-US")}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                            {r.reversed && r.key !== "??" ? <Link className="text-oz-bad underline underline-offset-4" href={conversionsHref(r, "chargeback")} aria-label={`View ${r.reversed} chargebacks for ${r.label}`}>{r.reversed}</Link> : r.reversed}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{pct(r.cr)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#ECEBF5]">{formatMoney(r.revenue)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(r.earnings)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[#4BE3B0]">{formatMoney(r.margin)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{epc(r.epc)}</td>
                          <td className="px-5 py-2.5">
                            <span className="flex justify-end gap-0.5">
                              {drill(r) && (
                                <button
                                  type="button"
                                  onClick={() => refilter(drill(r)!)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#8A889C] hover:bg-[#8B6CFF]/[0.12] hover:text-[#CBC0FF]"
                                  title={`Only ${r.label}`}
                                  aria-label={`Filter to ${r.label}`}
                                >
                                  <Filter className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <Link
                                href={conversionsHref(r)}
                                className="inline-flex h-7 items-center rounded-md px-1.5 text-[12px] font-medium text-[#8A889C] hover:bg-white/[0.04] hover:text-[#ECEBF5]"
                                title="See these conversions"
                              >
                                Conv.
                              </Link>
                            </span>
                          </td>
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
