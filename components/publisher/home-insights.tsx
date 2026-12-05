"use client"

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
  if (before <= 0) {
    return <span className="text-[11.5px] text-white/35">{now > 0 ? "new today" : "no change"}</span>
  }
  const pct = ((now - before) / before) * 100
  const up = pct >= 0
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11.5px] font-medium tabular-nums", up ? "text-[#3DDC97]" : "text-[#FF8080]")}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(pct).toFixed(0)}%
    </span>
  )
}

/** Today's numbers against yesterday's. */
export function TodayCard({ initial, className }: { initial?: HomeMetrics; className?: string }) {
  const m = useLiveMetrics(initial)
  const rows = [
    { label: "Earnings", icon: DollarSign, now: m.earnings.today, before: m.earnings.yesterday, show: formatMoney(m.earnings.today) },
    { label: "Clicks", icon: MousePointerClick, now: m.clicks.today, before: m.clicks.yesterday, show: m.clicks.today.toLocaleString("en-US") },
    { label: "Conversions", icon: Target, now: m.conversions.today, before: m.conversions.yesterday, show: m.conversions.today.toLocaleString("en-US") },
    {
      label: "Conversion rate",
      icon: Percent,
      now: rate(m.conversions.today, m.clicks.today),
      before: rate(m.conversions.yesterday, m.clicks.yesterday),
      show: `${rate(m.conversions.today, m.clicks.today).toFixed(1)}%`,
    },
  ]
  return (
    <Surface className={cn("p-5 sm:p-6", className)}>
      <div className="flex items-center justify-between">
        <Label>Today</Label>
        <span className="text-[12px] text-white/35">vs yesterday</span>
      </div>
      <ul className="mt-3 divide-y divide-white/[0.06]">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-3 py-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-white/60">
              <r.icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[14px] text-white/70">{r.label}</span>
            <span className="text-right">
              <span className="block font-display text-[17px] font-semibold tracking-[-0.02em] tabular-nums text-white">{r.show}</span>
              <Delta now={r.now} before={r.before} />
            </span>
          </li>
        ))}
      </ul>
    </Surface>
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
          <Label>Last 10 days</Label>
          <p className="mt-2 font-display text-[28px] font-semibold leading-none tracking-[-0.035em] tabular-nums text-white sm:text-[32px]">{shown}</p>
          <p className="mt-1.5 text-[12.5px] text-white/40">
            {KEYS.find((k) => k.key === key)?.label} · {range} (UTC)
          </p>
        </div>
        <div role="tablist" aria-label="Chart metric" className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
          {KEYS.map((k) => (
            <button
              key={k.key}
              type="button"
              role="tab"
              aria-selected={key === k.key}
              onClick={() => setKey(k.key)}
              className={cn(
                "rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors sm:px-3.5",
                key === k.key ? "bg-[#7C5CFF] text-white shadow-[0_6px_18px_-8px_rgba(124,92,255,0.9)]" : "text-white/55 hover:text-white",
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
      <div className="-ml-3 mt-5 h-[210px] sm:h-[240px]">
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
              tick={{ fontSize: 11.5, fill: "rgba(255,255,255,0.4)" }}
              tickFormatter={dayLabel}
              minTickGap={18}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={44}
              allowDecimals={key === "earnings"}
              tick={{ fontSize: 11.5, fill: "rgba(255,255,255,0.35)" }}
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
            <Area type="monotone" dataKey={key} stroke="#A090FF" strokeWidth={2.4} fill="url(#home-area)" dot={false} isAnimationActive={false} activeDot={{ r: 4, fill: "#fff", stroke: "#8C70FF", strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Surface>
  )
}
