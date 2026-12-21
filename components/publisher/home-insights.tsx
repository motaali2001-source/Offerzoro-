"use client"

import { Sparkline } from "@/components/shared/sparkline"
import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ArrowDownRight, ArrowUpRight, DollarSign, MousePointerClick, Percent, Target } from "lucide-react"
import { Label, Surface } from "@/components/publisher/studio"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

type Period = { today: number; yesterday: number; last30Days: number }
export type HomeMetrics = {
  clicks: Period
  conversions: Period
  earnings: Period
  daily: Array<{ day: string; clicks: number; conversions: number; earnings: number }>
}

const EMPTY: HomeMetrics = {
  clicks: { today: 0, yesterday: 0, last30Days: 0 },
  conversions: { today: 0, yesterday: 0, last30Days: 0 },
  earnings: { today: 0, yesterday: 0, last30Days: 0 },
  daily: [],
}

/** Metrics that follow the live stats feed (LiveStatsUpdater fires "statsUpdated"). */
function useLiveMetrics(initial?: HomeMetrics) {
  const [metrics, setMetrics] = useState<HomeMetrics>(initial ?? EMPTY)
  useEffect(() => {
    const onStats = (e: Event) => {
      const m = (e as CustomEvent).detail?.metrics
      if (m && m.clicks && m.daily) setMetrics(m)
    }
    window.addEventListener("statsUpdated", onStats)
    return () => window.removeEventListener("statsUpdated", onStats)
  }, [])
  return metrics
}

const rate = (conv: number, clicks: number) => (clicks > 0 ? (conv / clicks) * 100 : 0)

function Delta({ now, before }: { now: number; before: number }) {
  if (before <= 0 || now === before) {
    return <span className="text-[11.5px] text-oz-muted">{now > before ? "New" : "No change"}</span>
  }
  const pct = ((now - before) / before) * 100
  const up = pct >= 0
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11.5px] font-medium tabular-nums", up ? "text-[#3DDC97]" : "text-[#FF8080]")}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {up ? "+" : "−"}{Math.abs(pct).toFixed(0)}%
    </span>
  )
}

/** Today's numbers against yesterday's. */
export function TodayCard({ initial, className }: { initial?: HomeMetrics; className?: string }) {
  const m = useLiveMetrics(initial)
  const rows = [
    { label: "Earnings", icon: DollarSign, trend: m.daily.map((d) => d.earnings), now: m.earnings.today, before: m.earnings.yesterday, show: formatMoney(m.earnings.today) },
    { label: "Clicks", icon: MousePointerClick, trend: m.daily.map((d) => d.clicks), now: m.clicks.today, before: m.clicks.yesterday, show: m.clicks.today.toLocaleString("en-US") },
    { label: "Conversions", icon: Target, trend: m.daily.map((d) => d.conversions), now: m.conversions.today, before: m.conversions.yesterday, show: m.conversions.today.toLocaleString("en-US") },
    {
      label: "Conversion rate",
      icon: Percent,
      trend: m.daily.map((d) => rate(d.conversions, d.clicks)),
      now: rate(m.conversions.today, m.clicks.today),
      before: rate(m.conversions.yesterday, m.clicks.yesterday),
      show: `${rate(m.conversions.today, m.clicks.today).toFixed(1)}%`,
    },
  ]
  return (
    <section aria-label="Today compared with yesterday" className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4", className)}>
      {rows.map((r) => (
        <Surface key={r.label} as="article" className="oz-daily p-4 sm:p-5">
          <div className="flex items-center justify-between gap-1">
            <h2 className="text-[13px] font-medium tracking-normal text-oz-body sm:text-sm">{r.label}</h2>
            <span className="grid size-7 shrink-0 place-items-center rounded-lg sm:size-8">
              <r.icon className="size-4" />
            </span>
          </div>
          <p className="my-2 text-[clamp(1.25rem,2vw,1.8rem)] font-bold leading-tight tracking-tight tabular-nums text-white [overflow-wrap:anywhere]">{r.show}</p>
          <Sparkline values={r.trend} />
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-oz-muted">
            <Delta now={r.now} before={r.before} />
            <span>vs yesterday</span>
          </p>
        </Surface>
      ))}
    </section>
  )
}

type Key = "earnings" | "clicks" | "conversions"
const KEYS: { key: Key; label: string }[] = [
  { key: "earnings", label: "Earnings" },
  { key: "clicks", label: "Clicks" },
  { key: "conversions", label: "Conversions" },
]

const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

/** One chart for the last 10 days, switching between earnings, clicks and conversions. */
export function PerformanceCard({ initial, className }: { initial?: HomeMetrics; className?: string }) {
  const m = useLiveMetrics(initial)
  const [key, setKey] = useState<Key>("earnings")
  const data = m.daily
  const total = useMemo(() => data.reduce((sum, d) => sum + (d[key] || 0), 0), [data, key])
  const shown = key === "earnings" ? formatMoney(total) : total.toLocaleString("en-US")
  const range = data.length ? `${dayLabel(data[0].day)} – ${dayLabel(data[data.length - 1].day)}` : ""

  return (
    <Surface className={cn("p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Label>Performance · 10 days</Label>
          <p className="mt-2 [overflow-wrap:anywhere] text-[28px] font-semibold leading-none tracking-[-0.025em] tabular-nums text-white sm:text-[32px]">{shown}</p>
          <p className="mt-1.5 text-[12.5px] text-oz-muted">
            {KEYS.find((k) => k.key === key)?.label} {range ? `· ${range} (UTC)` : "· No data yet"}
          </p>
        </div>
        <div role="group" aria-label="Chart metric" className="inline-flex max-w-full overflow-auto rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
          {KEYS.map((k) => (
            <button
              key={k.key}
              type="button"
              aria-pressed={key === k.key}
              onClick={() => setKey(k.key)}
              className={cn(
                "rounded-lg px-2 py-2 text-[12.5px] font-medium transition-colors sm:px-3.5",
                key === k.key ? "bg-[#7C5CFF] text-white shadow-[0_6px_18px_-8px_rgba(124,92,255,0.9)]" : "text-oz-body hover:text-white",
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
      {data.length === 0 ? (
        <div className="mt-6 grid min-h-44 place-items-center rounded-xl border border-dashed border-white/15 px-4 text-center text-sm text-oz-muted">
          Your chart will appear here once traffic is recorded.
        </div>
        ) : (
        <div className="-ml-3 mt-5 h-[210px] sm:h-[222px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="home-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8C70FF" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#8C70FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11.5, fill: "rgba(255,255,255,0.65)" }}
                tickFormatter={dayLabel}
                minTickGap={18}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={44}
                allowDecimals={key === "earnings"}
                tick={{ fontSize: 11.5, fill: "rgba(255,255,255,0.65)" }}
                tickFormatter={(v: number) => (key === "earnings" ? `$${v}` : String(v))}
              />
              <Tooltip
                cursor={{ stroke: "rgba(255,255,255,0.18)" }}
                contentStyle={{ borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", background: "#13141C", color: "#F4F5F9", fontSize: 13 }}
                labelStyle={{ color: "rgba(255,255,255,0.55)" }}
                itemStyle={{ color: "#F4F5F9" }}
                labelFormatter={(l) => dayLabel(String(l))}
                formatter={(v: number) => [key === "earnings" ? formatMoney(v) : v.toLocaleString("en-US"), KEYS.find((k) => k.key === key)?.label]}
              />
              <Area type="monotone" dataKey={key} stroke="#b4a1ff" strokeWidth={3} fill="url(#home-area)" dot={false} isAnimationActive={false} activeDot={{ r: 4, fill: "#fff", stroke: "#8C70FF", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Surface>
  )
}
