"use client"

import { useEffect, useState } from "react"
import { BarChart3, DollarSign, Download, Filter, MousePointerClick, Percent, RefreshCw, Target } from "lucide-react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { getAdminStatistics } from "@/app/actions/statistics"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, Panel, Shimmer, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { cn } from "@/lib/utils"

type Stats = Awaited<ReturnType<typeof getAdminStatistics>>
type Data = Exclude<Stats, { error: string }>

const PRESETS = [
  { label: "Today", days: 0 },
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
]
const STATUS_BAR: Record<string, string> = {
  approved: "bg-emerald-500",
  pending: "bg-amber-400",
  rejected: "bg-rose-500",
  chargeback: "bg-orange-500",
}

const dayIso = (daysAgo: number) => {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().slice(0, 10)
}
const fmtDay = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })
const fieldCls =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E7E1FB] bg-[#F8F6FF] px-3.5 text-base text-[#1C1442] outline-none focus:border-[#7C61FF] focus:bg-white focus:ring-4 focus:ring-[#6A4CFF]/15 md:text-[14px]"

export function AdminStatistics() {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [preset, setPreset] = useState<number | null>(7)
  const [filters, setFilters] = useState({ startDate: dayIso(7), endDate: dayIso(0), offerId: "", country: "", status: "" })

  async function load(next = filters) {
    setLoading(true)
    const result = await getAdminStatistics({ ...next, offerId: next.offerId ? Number(next.offerId) : undefined })
    if (!("error" in result)) setData(result as Data)
    setLoading(false)
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const applyPreset = (days: number) => {
    setPreset(days)
    const next = { ...filters, startDate: dayIso(days), endDate: dayIso(0) }
    setFilters(next)
    load(next)
  }

  function exportCsv() {
    if (!data) return
    const rows = [
      ["Date", "Offer", "Country", "Status", "Revenue", "Payout", "Transaction ID"],
      ...data.recent.map((r) => [r.date, r.offer, r.country || "", r.status, r.revenue, r.payout, r.transactionId || ""]),
    ]
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `offerzoro-statistics-${data.dateRange.start}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const clear = () => {
    const next = { startDate: dayIso(7), endDate: dayIso(0), offerId: "", country: "", status: "" }
    setPreset(7)
    setFilters(next)
    load(next)
  }

  const statusTotal = data ? data.statuses.reduce((s, x) => s + x.count, 0) : 0

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Statistics"
        icon={BarChart3}
        title="Platform performance"
        description={data ? `${fmtDay(data.dateRange.start)} – ${fmtDay(data.dateRange.end)} across every publisher, offer and network.` : "Traffic, conversions and revenue across OfferZoro."}
        actions={
          <>
            <div className="inline-flex h-10 items-center rounded-full bg-white/[0.08] p-1 ring-1 ring-inset ring-white/15">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.days)}
                  aria-pressed={preset === p.days}
                  className={cn(
                    "h-full rounded-full px-3 text-[13px] font-semibold transition-colors",
                    preset === p.days ? "bg-white text-[#1C1442]" : "text-white/65 hover:text-white",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Button variant="glass" size="icon" onClick={() => setShowFilters(!showFilters)} aria-label="Filters" aria-expanded={showFilters}>
              <Filter />
            </Button>
            <Button variant="glass" size="icon" onClick={exportCsv} aria-label="Export CSV">
              <Download />
            </Button>
            <Button variant="glass" size="icon" onClick={() => load()} disabled={loading} aria-label="Refresh">
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </Button>
          </>
        }
      />

      {showFilters && (
        <Panel title="Filters" className="portal-enter">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-[13.5px] font-medium text-[#1C1442]/80">
              From
              <input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} className={fieldCls} />
            </label>
            <label className="text-[13.5px] font-medium text-[#1C1442]/80">
              To
              <input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} className={fieldCls} />
            </label>
            <label className="text-[13.5px] font-medium text-[#1C1442]/80">
              Country
              <select value={filters.country} onChange={(e) => setFilters({ ...filters, country: e.target.value })} className={fieldCls}>
                <option value="">All countries</option>
                {data?.countries.map((c) => c && <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="text-[13.5px] font-medium text-[#1C1442]/80">
              Offer
              <select value={filters.offerId} onChange={(e) => setFilters({ ...filters, offerId: e.target.value })} className={fieldCls}>
                <option value="">All offers</option>
                {data?.offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[13.5px] font-medium text-[#1C1442]/80">
              Status
              <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className={fieldCls}>
                <option value="">All statuses</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
                <option value="chargeback">Chargeback</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={clear}>
              Clear
            </Button>
            <Button
              onClick={() => {
                setPreset(null)
                load()
              }}
            >
              Apply filters
            </Button>
          </div>
        </Panel>
      )}

      {!data ? (
        <div className="space-y-5" aria-busy="true">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-[22px] bg-white p-5 ring-1 ring-[#1C1442]/[0.06]">
                <Shimmer className="h-3.5 w-20" />
                <Shimmer className="mt-4 h-7 w-24" />
              </div>
            ))}
          </div>
          <div className="rounded-[24px] bg-white p-6 ring-1 ring-[#1C1442]/[0.06]">
            <Shimmer className="h-60 w-full rounded-2xl" />
          </div>
        </div>
      ) : (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
          <StatGrid>
            <StatTile highlight icon={DollarSign} label="Revenue" value={`$${data.summary.revenue}`} hint={`$${data.summary.payout} paid to publishers`} />
            <StatTile icon={Target} tone="green" label="Conversions" value={data.summary.conversions.toLocaleString("en-US")} />
            <StatTile icon={MousePointerClick} tone="sky" label="Clicks" value={data.summary.clicks.toLocaleString("en-US")} />
            <StatTile icon={Percent} tone="amber" label="Conversion rate" value={`${data.summary.conversionRate}%`} hint={`EPC $${data.summary.epc}`} />
          </StatGrid>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel title="Revenue by day" description={`${data.dailyStats.length} day${data.dailyStats.length === 1 ? "" : "s"} with conversions`}>
              {data.dailyStats.length === 0 ? (
                <EmptyState icon={BarChart3} title="No conversions in this range" className="py-8" />
              ) : (
                <div className="-ml-2 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.dailyStats} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="adminRev" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#6A4CFF" stopOpacity={0.28} />
                          <stop offset="100%" stopColor="#6A4CFF" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="#1C1442" strokeOpacity={0.06} />
                      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6B6589" }} tickFormatter={fmtDay} minTickGap={24} />
                      <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 12, fill: "#6B6589" }} tickFormatter={(v) => `$${v}`} />
                      <Tooltip
                        cursor={{ stroke: "#6A4CFF", strokeOpacity: 0.25 }}
                        contentStyle={{ borderRadius: 14, border: "none", boxShadow: "0 18px 40px -18px rgba(28,20,66,0.45)", fontSize: 13 }}
                        formatter={(value: number, name: string) => [`$${Number(value).toFixed(2)}`, name === "revenue" ? "Revenue" : "Payout"]}
                        labelFormatter={(l) => fmtDay(String(l))}
                      />
                      <Area type="monotone" dataKey="revenue" stroke="#6A4CFF" strokeWidth={2.5} fill="url(#adminRev)" />
                      <Area type="monotone" dataKey="payout" stroke="#10B981" strokeWidth={2} fill="transparent" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Conversion status" description={`${statusTotal.toLocaleString("en-US")} in this range`}>
              <div className="flex h-3 overflow-hidden rounded-full bg-[#1C1442]/[0.06]">
                {statusTotal > 0 &&
                  data.statuses.map((st) => (
                    <div key={st.status} className={STATUS_BAR[st.status] || "bg-[#1C1442]/30"} style={{ width: `${(st.count / statusTotal) * 100}%` }} />
                  ))}
              </div>
              <ul className="mt-5 space-y-2.5">
                {data.statuses.length === 0 ? (
                  <li className="text-[13.5px] text-[#6B6589]">No conversions in this range.</li>
                ) : (
                  data.statuses.map((st) => (
                    <li key={st.status} className="flex items-center justify-between text-[14px]">
                      <span className="flex items-center gap-2.5 capitalize text-[#1C1442]/75">
                        <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_BAR[st.status] || "bg-[#1C1442]/30")} />
                        {st.status}
                      </span>
                      <span className="tabular-nums">
                        <span className="font-semibold">{st.count}</span>
                        <span className="ml-2 text-[#6B6589]">${st.payout.toFixed(2)}</span>
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </Panel>
          </div>

          <Panel title="Recent conversions" bodyClassName="px-0 pb-2 sm:px-0">
            {data.recent.length === 0 ? (
              <EmptyState title="No conversions in this range" className="py-8" />
            ) : (
              <div style={{ ["--table-edge" as string]: "1.5rem" }}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {["Date", "Offer", "Country", "Status", "Revenue", "Payout", "Transaction"].map((h) => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recent.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="text-[13px] text-[#1C1442]/60">
                          {new Date(r.date).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                        </TableCell>
                        <TableCell className="max-w-[240px] truncate font-semibold">{r.offer}</TableCell>
                        <TableCell>{r.country || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={r.status === "approved" ? "success" : r.status === "pending" ? "warning" : "destructive"} className="capitalize">
                            {r.status}
                          </Badge>
                        </TableCell>
                        <TableCell>${r.revenue}</TableCell>
                        <TableCell className="font-semibold">${r.payout}</TableCell>
                        <TableCell className="max-w-[160px] truncate font-mono text-[12px] text-[#1C1442]/45">{r.transactionId || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  )
}
