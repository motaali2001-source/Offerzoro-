"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Shimmer } from "@/components/shared/ui-kit"
import { cn } from "@/lib/utils"
import { Calendar, Check, ChevronDown, Download, RefreshCw, SlidersHorizontal, TrendingUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { getPublisherStatistics } from "@/app/actions/statistics"
import { OfferIcon } from "@/components/home/offer-icon"
import { EmptyNote, Label, MetricStrip, StatusChip, Surface } from "@/components/publisher/studio"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"

interface StatisticsData {
  summary: {
    clicks: number
    conversions: number
    revenue: string
    payout: string
    epc: string
    avgPayout: string
    conversionRate: string
  }
  conversionsByStatus: Array<{ status: string; count: number; revenue: string; payout: string }>
  dailyStats: Array<{ date: string; conversions: number; revenue: number; payout: number }>
  topOffers: Array<{ offerId: number; offerName: string; offerImage?: string | null; conversions: number; revenue: string; payout: string }>
  countryStats: Array<{ country: string; conversions: number; revenue: string; payout: string }>
  recentConversions: Array<{
    id: number
    offerId: number
    offerName: string
    offerImage?: string | null
    status: string
    revenue: string
    payout: string
    country: string
    transactionId: string | null
    createdAt: string
  }>
  countryOptions: string[]
  myOffers: Array<{ id: number; name: string }>
  dateRange: { start: string; end: string }
}

function flagEmoji(code: string) {
  if (!code || code.length !== 2) return ""
  return code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
}

function formatDate(iso: string) {
  if (!iso) return "-"
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function isoDaysAgo(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().split("T")[0]
}

export function StatisticsDashboard() {
  const [data, setData] = useState<StatisticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    offerId: undefined as number | undefined,
    status: "",
    country: "",
  })
  const [showFilters, setShowFilters] = useState(false)
  const [preset, setPreset] = useState<number | null>(30)

  const fetchStats = async (override?: typeof filters) => {
    setLoading(true)
    const f = override || filters
    const result = await getPublisherStatistics(f)
    if (!("error" in result)) {
      setData(result as StatisticsData)
      if (!f.startDate) {
        setFilters((prev) => ({ ...prev, startDate: result.dateRange.start, endDate: result.dateRange.end }))
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    // Open on the last 30 days, matching the highlighted range button.
    const initial = { ...filters, startDate: isoDaysAgo(30), endDate: new Date().toISOString().split("T")[0] }
    setFilters(initial)
    fetchStats(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const applyFilters = () => {
    setPreset(null)
    fetchStats()
    setShowFilters(false)
  }

  const resetFilters = () => {
    setPreset(30)
    const cleared = { startDate: "", endDate: "", offerId: undefined, status: "", country: "" }
    setFilters(cleared)
    fetchStats(cleared)
  }

  const applyPreset = (days: number) => {
    setPreset(days)
    const next = { ...filters, startDate: isoDaysAgo(days), endDate: new Date().toISOString().split("T")[0] }
    setFilters(next)
    fetchStats(next)
  }

  const exportCsv = () => {
    if (!data) return
    const header = ["ID", "Date", "Offer", "Country", "Status", "Payout", "Transaction"]
    const rows = data.recentConversions.map((c) => [
      c.id,
      c.createdAt,
      `"${c.offerName.replace(/"/g, '""')}"`,
      c.country,
      c.status,
      c.payout,
      c.transactionId || "",
    ])
    const csv = [header, ...rows].map((r) => r.join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `statistics-${data.dateRange.start}-to-${data.dateRange.end}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading && !data) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading statistics">
        <div className="flex gap-2">
          <Shimmer className="h-10 w-40 rounded-full" />
          <Shimmer className="ml-auto h-10 w-28 rounded-full" />
        </div>
        <Shimmer className="h-[104px] w-full rounded-[22px]" />
        <Shimmer className="h-[340px] w-full rounded-[22px]" />
      </div>
    )
  }

  if (!data) return null

  const maxCountryPayout = Math.max(...data.countryStats.map((c) => Number(c.payout)), 1)
  const maxOfferPayout = Math.max(...data.topOffers.map((o) => Number(o.payout)), 1)
  const statusTotal = data.conversionsByStatus.reduce((sum, s) => sum + s.count, 0)
  const STATUS_BAR: Record<string, string> = {
    approved: "bg-oz-good",
    pending: "bg-oz-warn",
    rejected: "bg-oz-bad",
    chargeback: "bg-oz-orange",
  }
  const fmtDay = (iso: string) =>
    new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  const RANGES = [
    { label: "Today", days: 0 },
    { label: "Last 7 days", days: 7 },
    { label: "Last 30 days", days: 30 },
    { label: "Last 90 days", days: 90 },
  ]
  const rangeLabel = RANGES.find((r) => r.days === preset)?.label ?? "Custom range"
  const filtersOn = Boolean(filters.offerId || filters.country || filters.status)
  const field =
    "h-11 w-full rounded-xl border border-oz-ink/10 bg-oz-ink/[0.04] px-3.5 text-base text-oz-ink outline-none focus:border-pz focus:ring-4 focus:ring-pz/20 md:text-[15px] [color-scheme:dark]"

  return (
    <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
      {/* Range, filters and export */}
      <div className="flex flex-wrap items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-10 items-center gap-2 rounded-full border border-oz-ink/10 bg-oz-ink/[0.05] pl-3.5 pr-3 text-[14.5px] font-medium text-oz-ink hover:bg-oz-ink/[0.08]"
            >
              <Calendar className="h-4 w-4 text-pz-soft" />
              {rangeLabel}
              <ChevronDown className="h-4 w-4 text-oz-faint" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52 rounded-2xl border-oz-ink/10 bg-oz-raised p-1.5">
            {RANGES.map((r) => (
              <DropdownMenuItem
                key={r.label}
                onSelect={() => applyPreset(r.days)}
                className="justify-between rounded-xl px-2.5 py-2 text-[14.5px] text-oz-body focus:bg-oz-ink/[0.06] focus:text-oz-ink"
              >
                {r.label}
                {preset === r.days && <Check className="h-4 w-4 text-pz-soft" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              onSelect={() => setShowFilters(true)}
              className="rounded-xl px-2.5 py-2 text-[14.5px] text-oz-body focus:bg-oz-ink/[0.06] focus:text-oz-ink"
            >
              Custom dates…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span className={cn("text-[14px] text-oz-faint", rangeLabel !== "Custom range" && "hidden sm:inline")}>
          {fmtDay(data.dateRange.start)} – {fmtDay(data.dateRange.end)}
          {data.dateRange.start.slice(0, 4) !== data.dateRange.end.slice(0, 4) ? `, ${data.dateRange.end.slice(0, 4)}` : ""}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border px-3.5 text-[14px] font-medium transition-colors",
              filtersOn ? "border-pz/50 bg-pz/15 text-oz-ink" : "border-oz-ink/10 bg-oz-ink/[0.04] text-oz-body hover:text-oz-ink",
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Filters</span>
            {filtersOn && <span className="h-1.5 w-1.5 rounded-full bg-[#F3E6C8]" />}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            aria-label="Export CSV"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-oz-ink/10 bg-oz-ink/[0.04] text-oz-body hover:text-oz-ink"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => fetchStats()}
            disabled={loading}
            aria-label="Refresh"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-oz-ink/10 bg-oz-ink/[0.04] text-oz-body hover:text-oz-ink disabled:opacity-50"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      <Sheet open={showFilters} onOpenChange={setShowFilters}>
        <SheetContent side="right" className="w-full gap-0 border-oz-ink/10 bg-oz-surface p-0 sm:max-w-[420px]">
          <div className="border-b border-oz-ink/[0.07] px-6 pb-4 pt-6">
            <SheetTitle className="text-[20px] font-semibold tracking-[-0.015em] text-oz-ink">Refine this report</SheetTitle>
            <SheetDescription className="mt-1 text-[14px] text-oz-muted">Choose dates, an offer, a country or a status.</SheetDescription>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["From", "startDate"],
                ["To", "endDate"],
              ].map(([label, key]) => (
                <label key={key} className="space-y-1.5">
                  <span className="block text-[14px] font-medium text-oz-body">{label}</span>
                  <input
                    type="date"
                    value={(filters as Record<string, unknown>)[key] as string}
                    onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
                    className={field}
                  />
                </label>
              ))}
            </div>
            <label className="block space-y-1.5">
              <span className="block text-[14px] font-medium text-oz-body">Offer</span>
              <select
                value={filters.offerId || ""}
                onChange={(e) => setFilters((f) => ({ ...f, offerId: e.target.value ? Number(e.target.value) : undefined }))}
                className={field}
              >
                <option value="">All offers</option>
                {data?.myOffers?.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-[14px] font-medium text-oz-body">Country</span>
              <select value={filters.country} onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value }))} className={field}>
                <option value="">All countries</option>
                {data?.countryOptions?.map((c) => (
                  <option key={c} value={c}>
                    {flagEmoji(c)} {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-[14px] font-medium text-oz-body">Status</span>
              <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className={field}>
                <option value="">All statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
                <option value="chargeback">Chargeback</option>
              </select>
            </label>
          </div>
          <div className="flex gap-2 border-t border-oz-ink/[0.07] px-6 py-4">
            <Button variant="frost" className="h-11 flex-1 rounded-full" onClick={resetFilters}>
              Reset
            </Button>
            <Button variant="bright" className="h-11 flex-1 rounded-full font-semibold" onClick={applyFilters}>
              Show results
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <MetricStrip
        items={[
          { label: "Earnings", value: `$${data.summary.payout}`, note: `avg $${data.summary.avgPayout} per conversion`, tone: "brand" },
          { label: "Conversions", value: data.summary.conversions.toLocaleString("en-US"), note: `${data.summary.conversionRate}% of clicks` },
          { label: "Clicks", value: data.summary.clicks.toLocaleString("en-US"), note: "tracked clicks" },
          { label: "EPC", value: `$${data.summary.epc}`, note: "earnings per click", tone: "good" },
        ]}
      />

      <Surface className="p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Label>Earnings by day</Label>
            <p className="mt-1.5 text-[14px] text-oz-faint">
              {data.dailyStats.length} day{data.dailyStats.length === 1 ? "" : "s"} with activity
            </p>
          </div>
        </div>
        {data.dailyStats.length === 0 ? (
          <EmptyNote icon={TrendingUp} title="No earnings in this range" text="Pick a wider range to see the trend." className="py-12" />
        ) : (
          <div className="-ml-3 mt-4 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyStats} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="reportArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--pz)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--pz)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--oz-line)" strokeDasharray="3 5" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 12.5, fill: "var(--oz-faint)" }} tickFormatter={fmtDay} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 12.5, fill: "var(--oz-faint)" }} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  cursor={{ stroke: "var(--oz-field-2)", strokeDasharray: "3 4" }}
                  contentStyle={{ borderRadius: 14, border: "1px solid var(--oz-line)", background: "var(--popover)", color: "var(--oz-ink)", fontSize: 14, boxShadow: "0 18px 40px -18px rgba(0,0,0,0.45)" }}
                  labelStyle={{ color: "var(--oz-muted)" }}
                  itemStyle={{ color: "var(--oz-ink)", fontWeight: 600 }}
                  formatter={(value: number) => [`$${value.toFixed(2)}`, "Earnings"]}
                  labelFormatter={(label) => fmtDay(String(label))}
                />
                <Area type="monotone" dataKey="payout" stroke="var(--pz-text)" strokeWidth={2.6} fill="url(#reportArea)" isAnimationActive animationDuration={1400} animationEasing="ease-out" activeDot={{ r: 5, fill: "var(--oz-canvas)", stroke: "var(--pz-text)", strokeWidth: 2.5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Status split under the chart */}
        <div className="mt-5 border-t border-oz-ink/[0.06] pt-5">
          <div className="flex items-center justify-between text-[13.5px] text-oz-faint">
            <span>By status</span>
            <span>{statusTotal.toLocaleString("en-US")} conversions</span>
          </div>
          <div className="mt-2.5 flex h-2.5 gap-1 overflow-hidden rounded-full">
            {statusTotal > 0 ? (
              ["approved", "pending", "rejected", "chargeback"].map((st) => {
                const c = data.conversionsByStatus.find((x) => x.status === st)?.count || 0
                return c ? <div key={st} className={cn("pz-grow rounded-full", STATUS_BAR[st])} style={{ width: `${(c / statusTotal) * 100}%` }} /> : null
              })
            ) : (
              <div className="w-full rounded-full bg-oz-ink/[0.06]" />
            )}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
            {["approved", "pending", "rejected", "chargeback"].map((st) => {
              const row = data.conversionsByStatus.find((x) => x.status === st)
              return (
                <li key={st} className="flex items-center justify-between gap-2 text-[14px]">
                  <span className="flex items-center gap-2 capitalize text-oz-muted">
                    <span className={cn("h-2 w-2 rounded-full", STATUS_BAR[st])} />
                    {st}
                  </span>
                  <span className="tabular-nums text-oz-ink">
                    {row?.count || 0}
                    <span className="ml-1.5 text-oz-faint">${row?.payout || "0.00"}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </Surface>

      <BreakdownCard
        offers={data.topOffers.map((o) => ({
          key: String(o.offerId),
          name: o.offerName,
          image: o.offerImage,
          sub: `${o.conversions} conversion${o.conversions === 1 ? "" : "s"}`,
          value: Number(o.payout),
          share: Number(o.payout) / maxOfferPayout,
        }))}
        countries={data.countryStats.map((c) => ({
          key: c.country,
          name: c.country,
          flag: flagEmoji(c.country),
          sub: `${c.conversions} conversion${c.conversions === 1 ? "" : "s"}`,
          value: Number(c.payout),
          share: Number(c.payout) / maxCountryPayout,
        }))}
      />

      <Surface className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-5 pb-3 sm:p-6 sm:pb-3">
          <div>
            <Label>In this range</Label>
            <p className="mt-1.5 text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">Latest conversions</p>
          </div>
          <Link href="/publisher/conversions" className="rounded-full px-2.5 py-1 text-[14px] font-medium text-pz-soft hover:bg-oz-ink/[0.05] hover:text-oz-ink">
            All conversions →
          </Link>
        </div>
        {data.recentConversions.length === 0 ? (
          <EmptyNote title="No conversions for this range" className="py-8" />
        ) : (
          <ul className="divide-y divide-oz-ink/[0.06] border-t border-oz-ink/[0.06]">
            {data.recentConversions.slice(0, 8).map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                <OfferIcon src={c.offerImage} name={c.offerName} className="h-10 w-10 shrink-0 rounded-xl text-[13px] ring-1 ring-oz-ink/10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-oz-ink">{c.offerName}</p>
                  <p className="truncate text-[13.5px] text-oz-faint">
                    {formatDate(c.createdAt)} · {flagEmoji(c.country)} {c.country}
                    <span className="hidden font-mono text-[12.5px] text-oz-faint sm:inline"> · {c.transactionId || "no transaction ID"}</span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[15px] font-semibold tabular-nums text-oz-ink">${c.payout}</span>
                  <StatusChip status={c.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Surface>
    </div>
  )
}

type Row = { key: string; name: string; image?: string | null; flag?: string; sub: string; value: number; share: number }

/** Top offers and countries in one card, switched by tabs. */
function BreakdownCard({ offers, countries }: { offers: Row[]; countries: Row[] }) {
  const [tab, setTab] = useState<"offers" | "countries">("offers")
  const rows = tab === "offers" ? offers : countries
  return (
    <Surface className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Label>Where earnings come from</Label>
          <p className="mt-1.5 text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">{tab === "offers" ? "Top offers" : "Top countries"}</p>
        </div>
        <div role="tablist" aria-label="Breakdown" className="inline-flex rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-1">
          {(["offers", "countries"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[13.5px] font-medium capitalize transition-colors",
                tab === t ? "bg-oz-ink text-oz-on-ink" : "text-oz-muted hover:text-oz-ink",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyNote title="No data for this range" className="py-8" />
      ) : (
        <ol className="mt-4 space-y-2">
          {rows.map((r, i) => (
            <li key={r.key} className="relative overflow-hidden rounded-2xl border border-oz-ink/[0.05] px-3 py-2.5">
              <div
                aria-hidden="true"
                className="pz-grow absolute inset-y-0 left-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--pz)_30%,transparent),color-mix(in_srgb,var(--pz)_5%,transparent))]"
                style={{ width: `${Math.max(4, r.share * 100)}%` }}
              />
              <div className="relative flex items-center gap-3">
                <span className="w-5 text-center text-[13.5px] font-semibold tabular-nums text-oz-faint">{i + 1}</span>
                {r.flag !== undefined ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-oz-ink/[0.06] text-[18px]">{r.flag || "🌐"}</span>
                ) : (
                  <OfferIcon src={r.image} name={r.name} className="h-9 w-9 shrink-0 rounded-xl text-[13px] ring-1 ring-oz-ink/10" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-oz-ink">{r.name}</p>
                  <p className="text-[13px] text-oz-faint">{r.sub}</p>
                </div>
                <span className="text-[15px] font-semibold tabular-nums text-oz-ink">${r.value.toFixed(2)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Surface>
  )
}
