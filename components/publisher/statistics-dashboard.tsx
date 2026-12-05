"use client"

import { useState, useEffect } from "react"
import { StatTile, Panel, EmptyState, Shimmer } from "@/components/shared/ui-kit"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import {
  TrendingUp, DollarSign, MousePointer,
  RefreshCw, Filter, Globe, Target, Hash, ListOrdered,
  CheckCircle, Clock, XCircle, AlertCircle, Download,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { getPublisherStatistics } from "@/app/actions/statistics"
import { OfferIcon } from "@/components/home/offer-icon"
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

const statusConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string; badge: string }> = {
  approved: { icon: CheckCircle, color: "text-oz-good", bgColor: "bg-oz-good-soft dark:bg-green-950/30", badge: "bg-oz-good-soft text-oz-good dark:bg-green-900/40 dark:text-green-300" },
  pending: { icon: Clock, color: "text-oz-warn", bgColor: "bg-oz-warn-soft dark:bg-yellow-950/30", badge: "bg-oz-warn-soft text-oz-warn dark:bg-yellow-900/40 dark:text-yellow-300" },
  rejected: { icon: XCircle, color: "text-oz-bad", bgColor: "bg-oz-bad-soft dark:bg-red-950/30", badge: "bg-oz-bad-soft text-oz-bad dark:bg-red-900/40 dark:text-red-300" },
  chargeback: { icon: AlertCircle, color: "text-oz-orange", bgColor: "bg-oz-orange-soft dark:bg-orange-950/30", badge: "bg-oz-orange-soft text-oz-orange dark:bg-orange-900/40 dark:text-orange-300" },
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
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((i) => <Shimmer key={i} className="h-10 w-20 rounded-full" />)}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl bg-oz-surface p-5 ring-1 ring-oz-ink/[0.06]">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="mt-4 h-7 w-24" />
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-oz-surface p-6 ring-1 ring-oz-ink/[0.06]">
          <Shimmer className="h-5 w-40" />
          <Shimmer className="mt-5 h-56 w-full rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!data) return null

  const maxCountryPayout = Math.max(...data.countryStats.map((c) => Number(c.payout)), 1)
  const statusTotal = data.conversionsByStatus.reduce((sum, s) => sum + s.count, 0)
  const STATUS_BAR: Record<string, string> = {
    approved: "bg-emerald-500",
    pending: "bg-amber-400",
    rejected: "bg-rose-500",
    chargeback: "bg-orange-500",
  }
  const fmtDay = (iso: string) =>
    new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-US", { month: "short", day: "numeric" })

  return (
    <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl bg-oz-surface p-3 ring-1 ring-oz-ink/[0.06] shadow-[0_14px_34px_-30px_rgba(28,20,66,0.35)] sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 items-center rounded-full bg-oz-ink/[0.055] p-1">
            {[
              { label: "Today", days: 0 },
              { label: "7D", days: 7 },
              { label: "30D", days: 30 },
              { label: "90D", days: 90 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.days)}
                aria-pressed={preset === p.days}
                className={cn(
                  "h-full select-none rounded-full px-3.5 text-[13.5px] font-semibold transition-[background-color,color,box-shadow] duration-150",
                  preset === p.days ? "bg-oz-surface text-oz-ink shadow-[0_1px_2px_rgba(28,20,66,0.08),0_4px_12px_-6px_rgba(28,20,66,0.18)]" : "text-oz-ink/55 hover:text-oz-ink",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="hidden text-[13px] text-oz-muted md:block">
            {fmtDay(data.dateRange.start)} – {fmtDay(data.dateRange.end)}
            {data.dateRange.start.slice(0, 4) !== data.dateRange.end.slice(0, 4) ? `, ${data.dateRange.end.slice(0, 4)}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant={showFilters ? "secondary" : "outline"} size="sm" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
            <Filter /> Filters
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download /> Export
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => fetchStats()} disabled={loading} aria-label="Refresh">
            <RefreshCw className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      {showFilters && (
        <Panel title="Refine this report" className="portal-enter">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["From", "startDate"],
              ["To", "endDate"],
            ].map(([label, key]) => (
              <label key={key} className="space-y-1.5">
                <span className="block text-[13.5px] font-medium text-oz-ink/80">{label}</span>
                <input
                  type="date"
                  value={(filters as Record<string, unknown>)[key] as string}
                  onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-oz-field bg-oz-soft px-3.5 text-base text-oz-ink outline-none focus:border-oz-brand focus:bg-oz-surface focus:ring-4 focus:ring-oz-brand/15 md:text-[14px]"
                />
              </label>
            ))}
            <label className="space-y-1.5">
              <span className="block text-[13.5px] font-medium text-oz-ink/80">Offer</span>
              <select
                value={filters.offerId || ""}
                onChange={(e) => setFilters((f) => ({ ...f, offerId: e.target.value ? Number(e.target.value) : undefined }))}
                className="h-11 w-full rounded-xl border border-oz-field bg-oz-soft px-3.5 text-base text-oz-ink outline-none focus:border-oz-brand focus:bg-oz-surface focus:ring-4 focus:ring-oz-brand/15 md:text-[14px]"
              >
                <option value="">All offers</option>
                {data?.myOffers?.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="block text-[13.5px] font-medium text-oz-ink/80">Country</span>
              <select
                value={filters.country}
                onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value }))}
                className="h-11 w-full rounded-xl border border-oz-field bg-oz-soft px-3.5 text-base text-oz-ink outline-none focus:border-oz-brand focus:bg-oz-surface focus:ring-4 focus:ring-oz-brand/15 md:text-[14px]"
              >
                <option value="">All countries</option>
                {data?.countryOptions?.map((c) => (
                  <option key={c} value={c}>
                    {flagEmoji(c)} {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="block text-[13.5px] font-medium text-oz-ink/80">Status</span>
              <select
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                className="h-11 w-full rounded-xl border border-oz-field bg-oz-soft px-3.5 text-base text-oz-ink outline-none focus:border-oz-brand focus:bg-oz-surface focus:ring-4 focus:ring-oz-brand/15 md:text-[14px]"
              >
                <option value="">All statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
                <option value="chargeback">Chargeback</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={resetFilters}>
              Reset
            </Button>
            <Button onClick={applyFilters}>Apply filters</Button>
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile highlight icon={DollarSign} label="Earnings" value={`$${data.summary.payout}`} hint={`Avg $${data.summary.avgPayout} per conversion`} />
        <StatTile icon={TrendingUp} tone="green" label="Conversions" value={data.summary.conversions.toLocaleString("en-US")} hint={`${data.summary.conversionRate}% conversion rate`} />
        <StatTile icon={MousePointer} tone="sky" label="Clicks" value={data.summary.clicks.toLocaleString("en-US")} hint="Tracked clicks" />
        <StatTile icon={Target} tone="amber" label="EPC" value={`$${data.summary.epc}`} hint="Earnings per click" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel title="Earnings over time" description={`${data.dailyStats.length} day${data.dailyStats.length === 1 ? "" : "s"} with activity`}>
          {data.dailyStats.length === 0 ? (
            <EmptyState icon={TrendingUp} title="No earnings in this range" description="Pick a wider range to see the trend." className="py-8" />
          ) : (
            <div className="-ml-2 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyStats} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="colorPayout" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--oz-brand)" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="var(--oz-brand)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--oz-line)" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--oz-muted)" }} tickFormatter={fmtDay} minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 12, fill: "var(--oz-muted)" }} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    cursor={{ stroke: "var(--oz-brand)", strokeOpacity: 0.35 }}
                    contentStyle={{ borderRadius: 14, border: "1px solid var(--oz-line)", background: "var(--oz-raised)", color: "var(--oz-ink)", boxShadow: "0 18px 40px -18px rgba(0,0,0,0.6)", fontSize: 13 }}
                    labelStyle={{ color: "var(--oz-muted)" }}
                    itemStyle={{ color: "var(--oz-ink)" }}
                    formatter={(value: number) => [`$${value.toFixed(2)}`, "Earnings"]}
                    labelFormatter={(label) => fmtDay(String(label))}
                  />
                  <Area type="monotone" dataKey="payout" stroke="var(--oz-brand-text)" strokeWidth={2.5} fill="url(#colorPayout)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Status breakdown" description={`${statusTotal.toLocaleString("en-US")} conversions in this range`}>
          <div className="flex h-3 overflow-hidden rounded-full bg-[#0F1222]/[0.06]">
            {statusTotal > 0 &&
              ["approved", "pending", "rejected", "chargeback"].map((st) => {
                const c = data.conversionsByStatus.find((x) => x.status === st)?.count || 0
                return c ? <div key={st} className={STATUS_BAR[st]} style={{ width: `${(c / statusTotal) * 100}%` }} /> : null
              })}
          </div>
          <ul className="mt-5 space-y-2.5">
            {["approved", "pending", "rejected", "chargeback"].map((st) => {
              const row = data.conversionsByStatus.find((x) => x.status === st)
              return (
                <li key={st} className="flex items-center justify-between gap-3 text-[14px]">
                  <span className="flex items-center gap-2.5 capitalize text-oz-ink/75">
                    <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_BAR[st])} />
                    {st}
                  </span>
                  <span className="tabular-nums">
                    <span className="font-semibold">{row?.count || 0}</span>
                    <span className="ml-2 text-oz-muted">${row?.payout || "0.00"}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Top offers" icon={ListOrdered}>
          {data.topOffers.length === 0 ? (
            <EmptyState title="No data for this range" className="py-8" />
          ) : (
            <ol className="space-y-1">
              {data.topOffers.map((offer, index) => (
                <li key={offer.offerId} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-oz-soft">
                  <span className="w-5 text-center text-[13px] font-semibold tabular-nums text-oz-ink/35">{index + 1}</span>
                  <OfferIcon src={offer.offerImage} name={offer.offerName} className="h-10 w-10 shrink-0 rounded-xl text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{offer.offerName}</p>
                    <p className="text-[12.5px] text-oz-muted">{offer.conversions} conversions</p>
                  </div>
                  <span className="text-[14.5px] font-semibold tabular-nums text-oz-brand-ink">${offer.payout}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="By country" icon={Globe}>
          {data.countryStats.length === 0 ? (
            <EmptyState title="No data for this range" className="py-8" />
          ) : (
            <div className="space-y-3.5">
              {data.countryStats.map((c) => (
                <div key={c.country}>
                  <div className="mb-1.5 flex items-center justify-between text-[14px]">
                    <span className="font-medium">
                      <span className="mr-1.5">{flagEmoji(c.country)}</span>
                      {c.country}
                      <span className="ml-2 text-[12.5px] text-oz-muted">{c.conversions} conv.</span>
                    </span>
                    <span className="font-semibold tabular-nums">${c.payout}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#0F1222]/[0.06]">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#8F74FF] to-oz-brand-hover" style={{ width: `${(Number(c.payout) / maxCountryPayout) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Conversion details" description={`The ${data.recentConversions.length} most recent conversions in this range`} bodyClassName="px-0 pb-2 sm:px-0">
        {data.recentConversions.length === 0 ? (
          <EmptyState title="No conversions for this range" className="py-8" />
        ) : (
          <>
            <ul className="divide-y divide-oz-ink/[0.05] px-2 md:hidden">
              {data.recentConversions.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3 py-3">
                  <OfferIcon src={c.offerImage} name={c.offerName} className="h-10 w-10 shrink-0 rounded-xl text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{c.offerName}</p>
                    <p className="truncate text-[12.5px] text-oz-muted">
                      {formatDate(c.createdAt)} · {flagEmoji(c.country)} {c.country}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[14.5px] font-semibold tabular-nums">${c.payout}</span>
                    <Badge variant={c.status === "approved" ? "success" : c.status === "pending" ? "warning" : "destructive"} className="capitalize">
                      {c.status}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden md:block" style={{ ["--table-edge" as string]: "1.5rem" }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Offer</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Payout</TableHead>
                    <TableHead>Transaction</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentConversions.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="text-[13px] text-oz-ink/60">{formatDate(c.createdAt)}</TableCell>
                      <TableCell>
                        <div className="flex max-w-[260px] items-center gap-2.5">
                          <OfferIcon src={c.offerImage} name={c.offerName} className="h-8 w-8 shrink-0 rounded-lg text-[11px]" />
                          <span className="truncate font-semibold">{c.offerName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {flagEmoji(c.country)} {c.country}
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.status === "approved" ? "success" : c.status === "pending" ? "warning" : "destructive"} className="capitalize">
                          {c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">${c.payout}</TableCell>
                      <TableCell className="max-w-[160px] truncate font-mono text-[12px] text-oz-ink/50">{c.transactionId || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
