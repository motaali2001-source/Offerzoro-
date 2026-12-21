"use client"

import { Outcomes } from "@/components/shared/outcomes"
import { formatMoney } from "@/lib/money"
import { useState, useEffect, useRef } from "react"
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
  d.setUTCDate(d.getUTCDate() - Math.max(0, days - 1))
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

  const [applied, setApplied] = useState(filters)
  const [metric, setMetric] = useState<"conversions" | "payout">("conversions")
  const [failed, setFailed] = useState(false)
  const request = useRef(0)
  const fetchStats = async (f: typeof filters, days: number | null = preset) => {
    const id = ++request.current
    setLoading(true)
    setFailed(false)
    try {
      const result = await getPublisherStatistics(f)
      if (id !== request.current) return
      if ("error" in result) throw new Error("Report unavailable")
      setData(result as StatisticsData)
      setApplied(f)
      setFilters(f)
      setPreset(days)
    } catch {
      if (id === request.current) setFailed(true)
    } finally {
      if (id === request.current) setLoading(false)
    }
  }

  useEffect(() => {
    // Open on the last 30 days, matching the highlighted range button.
    const initial = { ...filters, startDate: isoDaysAgo(30), endDate: new Date().toISOString().split("T")[0] }
    setFilters(initial)
    fetchStats(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const invalidRange = !filters.startDate || !filters.endDate || filters.startDate > filters.endDate
  const applyFilters = () => {
    if (invalidRange) return
    fetchStats(filters, null)
    setShowFilters(false)
  }

  const applyPreset = (days: number, reset = false) => {
    const base = reset ? { country: "", offerId: undefined, status: "" } : applied
    fetchStats({ ...base, startDate: isoDaysAgo(days), endDate: isoDaysAgo(0) }, days)
  }

  const resetFilters = () => {
    applyPreset(30, true)
    setShowFilters(false)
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

  if (!data) return <p role="alert">Unable to load statistics. <button className="underline" onClick={resetFilters}>Try again</button></p>

  const maxCountryPayout = Math.max(...data.countryStats.map((c) => Number(c.payout)), 1)
  const maxOfferPayout = Math.max(...data.topOffers.map((o) => Number(o.payout)), 1)
  const approved = data.conversionsByStatus.find((row) => row.status === "approved")
  const earned = Number(approved?.payout ?? 0)
  const clicks = data.summary.clicks
  const statusName = applied.status === "chargeback" ? "Chargebacks" : applied.status || "All statuses"
  const changeStatus = (status: string) => fetchStats({ ...applied, status })
  const fmtDay = (iso: string) =>
    new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  const RANGES = [
    { label: "Today", days: 0 },
    { label: "Last 7 days", days: 7 },
    { label: "Last 30 days", days: 30 },
    { label: "Last 90 days", days: 90 },
  ]
  const rangeLabel = RANGES.find((r) => r.days === preset)?.label ?? "Custom range"
  const filtersOn = Boolean(applied.offerId || applied.country || applied.status)
  const field =
    "h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-base text-white outline-none focus:border-[#8C70FF] focus:ring-4 focus:ring-[#7C5CFF]/20 md:text-[14px] [color-scheme:dark]"

  return (
    <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
      {failed && <p role="alert" className="text-oz-bad">Update failed. Previous report shown. Try refreshing.</p>}
      {/* Range, filters and export */}
      <div className="flex flex-wrap items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] pl-3.5 pr-3 text-[13.5px] font-medium text-white hover:bg-white/[0.08]"
            >
              <Calendar className="h-4 w-4 text-[#B2A4FF]" />
              {rangeLabel}
              <ChevronDown className="h-4 w-4 text-oz-muted" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52 rounded-2xl border-white/10 bg-[#11121A] p-1.5">
            {RANGES.map((r) => (
              <DropdownMenuItem
                key={r.label}
                onSelect={() => applyPreset(r.days)}
                className="justify-between rounded-xl px-2.5 py-2 text-[13.5px] text-white/80 focus:bg-white/[0.06] focus:text-white"
              >
                {r.label}
                {preset === r.days && <Check className="h-4 w-4 text-[#B2A4FF]" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              onSelect={() => { setFilters(applied); setShowFilters(true) }}
              className="rounded-xl px-2.5 py-2 text-[13.5px] text-white/80 focus:bg-white/[0.06] focus:text-white"
            >
              Custom dates…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span className={cn("text-[13px] text-oz-muted", rangeLabel !== "Custom range" && "hidden sm:inline")}>
          {fmtDay(data.dateRange.start)} – {fmtDay(data.dateRange.end)}
          {data.dateRange.start.slice(0, 4) !== data.dateRange.end.slice(0, 4) ? `, ${data.dateRange.end.slice(0, 4)}` : ""}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Filters" onClick={() => { setFilters(applied); setShowFilters(true) }}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
              filtersOn ? "border-[#7C5CFF]/50 bg-[#7C5CFF]/15 text-white" : "border-white/10 bg-white/[0.04] text-white/70 hover:text-white",
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Filters</span>
            {filtersOn && <span className="h-1.5 w-1.5 rounded-full bg-[#B2A4FF]" />}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading} aria-label="Export up to 100 recent conversions as CSV" title="CSV · Latest 100 conversions"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 hover:text-white"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => fetchStats(applied)}
            disabled={loading}
            aria-label="Refresh"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      <Sheet open={showFilters} onOpenChange={setShowFilters}>
        <SheetContent side="right" className="w-full gap-0 border-white/10 bg-[#0E0F17] p-0 sm:max-w-[420px]">
          <div className="border-b border-white/[0.07] px-6 pb-4 pt-6">
            <SheetTitle className="font-display text-[20px] font-semibold tracking-[-0.03em] text-white">Refine this report</SheetTitle>
            <SheetDescription className="mt-1 text-[13px] text-white/50">Choose dates, an offer, a country or a status.</SheetDescription>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["From", "startDate"],
                ["To", "endDate"],
              ].map(([label, key]) => (
                <label key={key} className="space-y-1.5">
                  <span className="block text-[13px] font-medium text-white/70">{label}</span>
                  <input
                    type="date"
                    value={(filters as Record<string, unknown>)[key] as string}
                    onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
                    className={field}
                  />
                </label>
              ))}
            </div>
            {invalidRange && <p className="text-sm text-oz-warn">Choose both dates with the start on or before the end.</p>}
            <label className="block space-y-1.5">
              <span className="block text-[13px] font-medium text-white/70">Offer</span>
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
              <span className="block text-[13px] font-medium text-white/70">Country</span>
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
              <span className="block text-[13px] font-medium text-white/70">Status</span>
              <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className={field}>
                <option value="">All statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
                <option value="chargeback">Chargeback</option>
              </select>
            </label>
          </div>
          <div className="flex gap-2 border-t border-white/[0.07] px-6 py-4">
            <Button variant="frost" className="h-11 flex-1 rounded-full" onClick={resetFilters}>
              Reset
            </Button>
            <Button variant="bright" className="h-11 flex-1 rounded-full font-semibold" disabled={invalidRange} onClick={applyFilters}>
              Show results
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <MetricStrip items={[
        { label: "Approved earnings", value: formatMoney(earned), note: `${approved?.count ?? 0} approved conversions`, tone: "good" },
        { label: "Clicks", value: clicks.toLocaleString("en-US"), note: "All tracked clicks" },
        { label: "Approved conversion rate", value: clicks ? `${(100 * (approved?.count ?? 0) / clicks).toFixed(2)}%` : "—", note: "Approved ÷ clicks" },
        { label: "Approved EPC", value: clicks ? formatMoney(earned / clicks) : "—", note: "Earnings per click", tone: "brand" },
      ]} />
      <Outcomes rows={data.conversionsByStatus} scope="All statuses · Select one to filter the charts and rows"
        active={applied.status} disabled={loading} onSelect={changeStatus} />
      <Surface className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Label>Daily activity · UTC</Label>
            <p className="mt-1 text-2xl font-bold tabular-nums">{metric === "payout" ? formatMoney(data.summary.payout) : data.summary.conversions.toLocaleString("en-US")}</p>
            <p className="mt-1 text-[13px] text-oz-muted"><span className="capitalize">{statusName}</span> · {data.dailyStats.length} active days</p>
          </div>
          <div className="oz-switch" role="group" aria-label="Daily metric">
            <button type="button" aria-pressed={metric === "conversions"} onClick={() => setMetric("conversions")}>Conversions</button>
            <button type="button" aria-pressed={metric === "payout"} onClick={() => setMetric("payout")}>Payout value</button>
          </div>
        </div>
        {metric === "payout" && <p className="mt-2 text-xs text-oz-muted">Face value of the selected conversions. Only approved payouts count as earnings.</p>}
        {data.dailyStats.length === 0 ? (
          <EmptyNote icon={TrendingUp} title="No matching conversions" text="Pick a wider range to see the trend." className="py-12" />
        ) : (
          <div className="-ml-3 mt-4 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyStats} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="reportArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8C70FF" stopOpacity={0.42} />
                    <stop offset="100%" stopColor="#8C70FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: "rgba(255,255,255,0.64)" }} tickFormatter={fmtDay} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11.5, fill: "rgba(255,255,255,0.64)" }} allowDecimals={metric === "payout"} tickFormatter={(v) => metric === "payout" ? `$${v}` : String(v)} />
                <Tooltip
                  cursor={{ stroke: "rgba(255,255,255,0.18)" }}
                  contentStyle={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", background: "#13141C", color: "#F4F5F9", fontSize: 13 }}
                  labelStyle={{ color: "rgba(255,255,255,0.55)" }}
                  itemStyle={{ color: "#F4F5F9" }}
                  formatter={(value: number) => metric === "payout" ? [formatMoney(value), "Payout value"] : [value, "Conversions"]}
                  labelFormatter={(label) => fmtDay(String(label))}
                />
                <Area type="linear" dataKey={metric} dot={data.dailyStats.length === 1 ? { r: 5 } : false} stroke="#A090FF" strokeWidth={2.4} fill="url(#reportArea)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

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
            <p className="mt-1.5 text-[16px] font-semibold tracking-[-0.015em] text-white">Latest conversions</p>
          </div>
          <Link href="/publisher/conversions" className="rounded-full px-2.5 py-1 text-[13px] font-medium text-[#C2B6FF] hover:bg-white/[0.05] hover:text-white">
            All conversions →
          </Link>
        </div>
        {data.recentConversions.length === 0 ? (
          <EmptyNote title="No conversions for this range" className="py-8" />
        ) : (
          <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {data.recentConversions.slice(0, 8).map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                <OfferIcon src={c.offerImage} name={c.offerName} className="h-10 w-10 shrink-0 rounded-xl text-xs ring-1 ring-white/10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-white">{c.offerName}</p>
                  <p className="truncate text-[12.5px] text-oz-muted">
                    {formatDate(c.createdAt)} · {flagEmoji(c.country)} {c.country}
                    <span className="hidden font-mono text-[11.5px] text-white/30 sm:inline"> · {c.transactionId || "no transaction ID"}</span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[14px] font-semibold tabular-nums text-white">${c.payout}</span>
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
          <Label>By payout value · selected statuses</Label>
          <p className="mt-1.5 text-[16px] font-semibold tracking-[-0.015em] text-white">{tab === "offers" ? "Top offers" : "Top countries"}</p>
        </div>
        <div role="tablist" aria-label="Breakdown" className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
          {(["offers", "countries"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[12.5px] font-medium capitalize transition-colors",
                tab === t ? "bg-white text-[#07080C]" : "text-white/55 hover:text-white",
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
            <li key={r.key} className="relative overflow-hidden rounded-2xl border border-white/[0.05] px-3 py-2.5">
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-[linear-gradient(90deg,rgba(124,92,255,0.22),rgba(124,92,255,0.04))]"
                style={{ width: `${Math.max(0, r.share * 100)}%` }}
              />
              <div className="relative flex items-center gap-3">
                <span className="w-5 text-center text-[12.5px] font-semibold tabular-nums text-white/35">{i + 1}</span>
                {r.flag !== undefined ? (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-[18px]">{r.flag || "🌐"}</span>
                ) : (
                  <OfferIcon src={r.image} name={r.name} className="h-9 w-9 shrink-0 rounded-xl text-xs ring-1 ring-white/10" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-white">{r.name}</p>
                  <p className="text-[12px] text-oz-muted">{r.sub}</p>
                </div>
                <span className="text-[14px] font-semibold tabular-nums text-white">${r.value.toFixed(2)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Surface>
  )
}
