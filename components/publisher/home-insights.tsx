"use client"

import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { ArrowDownRight, ArrowUpRight, DollarSign, MousePointerClick, Percent, Target } from "lucide-react"
import { Label, Surface } from "@/components/publisher/studio"
import { formatMoney } from "@/lib/money"
import { CountUp } from "@/components/publisher/motion"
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
    return <span className="text-[13px] text-oz-faint">{now > 0 ? "new today" : "no change"}</span>
  }
  const pct = ((now - before) / before) * 100
  const up = pct >= 0
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[13px] font-medium tabular-nums", up ? "text-oz-good" : "text-oz-bad")}>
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
        <span className="text-[13px] text-oz-faint">vs yesterday</span>
      </div>
      <ul className="mt-3 divide-y divide-oz-ink/[0.06]">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-3 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pz/[0.13] text-pz-text ring-1 ring-inset ring-pz/20">
              <r.icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[15.5px] text-oz-body">{r.label}</span>
            <span className="text-right">
              <span className="num block text-[19px] font-semibold text-oz-ink">
                <CountUp>{r.show}</CountUp>
              </span>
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
          <p className="num mt-2 text-[30px] font-semibold leading-none text-oz-ink sm:text-[36px]">
            <CountUp>{shown}</CountUp>
          </p>
          <p className="mt-1.5 text-[13.5px] text-oz-faint">
            {KEYS.find((k) => k.key === key)?.label} · {range} (UTC)
          </p>
        </div>
        <div role="tablist" aria-label="Chart metric" className="inline-flex rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-1">
          {KEYS.map((k) => (
            <button
              key={k.key}
              type="button"
              role="tab"
              aria-selected={key === k.key}
              onClick={() => setKey(k.key)}
              className={cn(
                "pz-press rounded-full px-3 py-1.5 text-[14px] font-medium sm:px-3.5",
                key === k.key ? "bg-oz-ink text-oz-on-ink shadow-[0_8px_20px_-10px_rgb(var(--pz-tint)/0.55)]" : "text-oz-muted hover:text-oz-ink",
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
                <stop offset="0%" stopColor="var(--pz)" stopOpacity={0.5} />
                <stop offset="100%" stopColor="var(--pz)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12.5, fill: "var(--oz-faint)" }}
              tickFormatter={dayLabel}
              minTickGap={18}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={44}
              allowDecimals={key === "earnings"}
              tick={{ fontSize: 12.5, fill: "var(--oz-faint)" }}
              tickFormatter={(v: number) => (key === "earnings" ? `$${v}` : String(v))}
            />
            <Tooltip
              cursor={{ stroke: "var(--oz-field-2)", strokeDasharray: "3 4" }}
              contentStyle={{ borderRadius: 14, border: "1px solid var(--oz-line)", background: "var(--popover)", color: "var(--oz-ink)", fontSize: 14, boxShadow: "0 18px 40px -18px rgba(0,0,0,0.45)" }}
              labelStyle={{ color: "var(--oz-muted)" }}
              itemStyle={{ color: "var(--oz-ink)", fontWeight: 600 }}
              labelFormatter={(l) => dayLabel(String(l))}
              formatter={(v: number) => [key === "earnings" ? formatMoney(v) : v.toLocaleString("en-US"), KEYS.find((k) => k.key === key)?.label]}
            />
            <Area type="monotone" dataKey={key} stroke="var(--pz-text)" strokeWidth={2.6} fill="url(#home-area)" dot={false} isAnimationActive animationDuration={1300} animationEasing="ease-out" activeDot={{ r: 5, fill: "var(--oz-canvas)", stroke: "var(--pz-text)", strokeWidth: 2.5 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Surface>
  )
}
