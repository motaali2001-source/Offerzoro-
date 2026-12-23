"use client"

import { useEffect, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react"
import { AreaChart, niceTicks, smoothPath } from "@/components/shared/area-chart"
import { Label, Surface } from "@/components/publisher/studio"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

type Period = { today: number; yesterday: number; last30Days: number; sameTimeYesterday?: number }
export type HomeMetrics = {
  clicks: Period
  conversions: Period
  earnings: Period
  daily: Array<{ day: string; clicks: number; conversions: number; earnings: number }>
  hourly?: { today: number[]; yesterday: number[] }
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
/** Yesterday up to this time of day when known (a fair comparison), else all of yesterday. */
const before = (p: Period) => p.sameTimeYesterday ?? p.yesterday
const perClick = (earned: number, clicks: number) => (clicks > 0 ? earned / clicks : 0)
const MINUS = "\u2212"

/* ------------------------------------------------------------------ */
/* KPI tiles: today's numbers, the change from yesterday, 10-day line  */
/* ------------------------------------------------------------------ */

function Change({ now, before, points = false }: { now: number; before: number; points?: boolean }) {
  if (points) {
    const diff = now - before
    if (Math.abs(diff) < 0.005) return <span className="text-[#A3A1B5]">No change</span>
    return (
      <span className={diff > 0 ? "text-[#4BE3B0]" : "text-[#FF8A80]"}>
        {diff > 0 ? "+" : MINUS}
        {Math.abs(diff).toFixed(2)} pt
      </span>
    )
  }
  if (before <= 0) return <span className="text-[#A3A1B5]">{now > 0 ? "New today" : "No change"}</span>
  const pct = ((now - before) / before) * 100
  if (Math.abs(pct) < 0.05) return <span className="text-[#A3A1B5]">No change</span>
  return (
    <span className={pct > 0 ? "text-[#4BE3B0]" : "text-[#FF8A80]"}>
      {pct > 0 ? "+" : MINUS}
      {Math.abs(pct).toFixed(1)}%
    </span>
  )
}

/** A 70 by 22 line of the last 10 days. Each tile uses its own scale. */
function MiniLine({ values }: { values: number[] }) {
  const clean = values.map((v) => (Number.isFinite(v) ? v : 0))
  if (clean.length < 2) return <span className="h-[22px] w-[70px]" />
  const max = Math.max(...clean)
  const min = Math.min(0, ...clean)
  const span = max - min || 1
  const pts = clean.map((v, i) => `${((i / (clean.length - 1)) * 118 + 1).toFixed(1)},${(29 - ((v - min) / span) * 26).toFixed(1)}`).join(" ")
  return (
    <svg aria-hidden="true" width="70" height="22" viewBox="0 0 120 32" className="shrink-0 overflow-visible">
      <polyline points={pts} fill="none" stroke={max > 0 ? "#8B6CFF" : "#3A394A"} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function KpiStrip({ initial, className }: { initial?: HomeMetrics; className?: string }) {
  const m = useLiveMetrics(initial)
  const d = m.daily
  const tiles = [
    { label: "Earned today", show: formatMoney(m.earnings.today), change: <Change now={m.earnings.today} before={before(m.earnings)} />, line: d.map((x) => x.earnings) },
    { label: "Clicks", show: m.clicks.today.toLocaleString("en-US"), change: <Change now={m.clicks.today} before={before(m.clicks)} />, line: d.map((x) => x.clicks) },
    { label: "Conversions", show: m.conversions.today.toLocaleString("en-US"), change: <Change now={m.conversions.today} before={before(m.conversions)} />, line: d.map((x) => x.conversions) },
    {
      label: "Conversion rate",
      show: `${rate(m.conversions.today, m.clicks.today).toFixed(2)}%`,
      change: <Change points now={rate(m.conversions.today, m.clicks.today)} before={rate(before(m.conversions), before(m.clicks))} />,
      line: d.map((x) => rate(x.conversions, x.clicks)),
    },
    {
      label: "Earned per click",
      show: `$${perClick(m.earnings.today, m.clicks.today).toFixed(3)}`,
      change: <Change now={perClick(m.earnings.today, m.clicks.today)} before={perClick(before(m.earnings), before(m.clicks))} />,
      line: d.map((x) => perClick(x.earnings, x.clicks)),
    },
  ]
  return (
    <section aria-label="Today compared with yesterday" className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5", className)}>
      {tiles.map((t, i) => (
        <article key={t.label} className={cn("min-w-0 rounded-[14px] border border-white/[0.09] bg-[#0C0C12] px-4 pb-3 pt-3.5", i === 4 && "col-span-2 md:col-span-1")}>
          <h2 className="truncate text-[13px] font-medium text-[#A3A1B5]">{t.label}</h2>
          <p className="mt-2 truncate text-[25px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-white sm:text-[28px]">{t.show}</p>
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[12.5px] font-medium tabular-nums">
            <p>
              {t.change}
              <span className="sr-only"> compared with yesterday at this time</span>
            </p>
            <MiniLine values={t.line} />
          </div>
        </article>
      ))}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Today against yesterday, hour by hour (UTC)                          */
/* ------------------------------------------------------------------ */

const CW = 1000
const CH = 200
const hourLabel = (k: number) => `${String(k % 24).padStart(2, "0")}:00`

/** Running totals: point k is what was earned before k:00 (k = 0 to 24). */
function running(perHour: number[]): number[] {
  const out = [0]
  let sum = 0
  for (let h = 0; h < 24; h++) {
    sum += perHour[h] || 0
    out.push(Math.round(sum * 100) / 100)
  }
  return out
}

export function TodayVsYesterday({ initial, nowHour: serverHour, className }: { initial?: HomeMetrics; nowHour: number; className?: string }) {
  const m = useLiveMetrics(initial)
  const [nowHour, setNowHour] = useState(serverHour)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const tick = () => setNowHour(new Date().getUTCHours())
    tick()
    const t = window.setInterval(tick, 60_000)
    return () => window.clearInterval(t)
  }, [])

  const today = useMemo(() => running(m.hourly?.today ?? []), [m.hourly])
  const yest = useMemo(() => running(m.hourly?.yesterday ?? []), [m.hourly])
  // Today's line runs to the end of the current hour (its total so far).
  const last = Math.min(24, nowHour + 1)
  const todaySoFar = m.earnings.today
  // The same figure as the tiles: yesterday up to this time of day.
  const yestByNow = m.earnings.sameTimeYesterday ?? yest[last]
  const ahead = Math.round((todaySoFar - yestByNow) * 100) / 100
  const empty = today[24] === 0 && yest[24] === 0

  const { ticks, top, xs, yT, yY, lineT, lineY } = useMemo(() => {
    const max = Math.max(today[24], yest[24], 0)
    const ticks = niceTicks(max, false)
    const top = ticks[ticks.length - 1] || 1
    const xs = Array.from({ length: 25 }, (_, k) => (k / 24) * CW)
    const yT = today.map((v) => CH - (v / top) * CH)
    const yY = yest.map((v) => CH - (v / top) * CH)
    return {
      ticks,
      top,
      xs,
      yT,
      yY,
      lineT: smoothPath(xs.slice(0, last + 1), yT.slice(0, last + 1)),
      lineY: smoothPath(xs, yY),
    }
  }, [today, yest, last])

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / Math.max(1, box.width)))
    setActive(Math.round(ratio * 24))
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault()
      const step = e.key === "ArrowRight" ? 1 : -1
      setActive((i) => (i === null ? last : Math.min(24, Math.max(0, i + step))))
    } else if (e.key === "Escape") {
      setActive(null)
    }
  }

  const at = active === null ? null : active
  const summary = empty
    ? "No earnings today or yesterday yet."
    : `So far today you have earned ${formatMoney(todaySoFar)}, against ${formatMoney(yestByNow)} by this time yesterday. Yesterday's full day was ${formatMoney(yest[24])}.`

  return (
    <Surface className={cn("flex flex-col p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-white">Today against yesterday</h2>
          <p className="mt-0.5 text-[13px] text-[#A3A1B5]">Earnings so far, hour by hour (UTC)</p>
        </div>
        <ul className="flex items-center gap-4 text-[13px] text-[#A3A1B5]" aria-label="Lines">
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-[3px] w-4 rounded-full bg-[#8B6CFF]" />
            Today
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-[#8A889C]" />
            Yesterday
          </li>
        </ul>
      </div>

      <dl className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-2 tabular-nums">
        <div>
          <dt className="text-[12.5px] text-[#A3A1B5]">Today so far</dt>
          <dd className="mt-0.5 text-[24px] font-semibold leading-none tracking-[-0.02em] text-white">{formatMoney(todaySoFar)}</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-[#A3A1B5]">Yesterday at this time</dt>
          <dd className="mt-0.5 text-[17px] font-medium leading-none text-[#CFCDE0]">{formatMoney(yestByNow)}</dd>
        </div>
        {!empty && (
          <p className={cn("text-[13px] font-medium", ahead > 0 ? "text-[#4BE3B0]" : ahead < 0 ? "text-[#FF8A80]" : "text-[#A3A1B5]")}>
            {ahead > 0 ? `${formatMoney(ahead)} ahead` : ahead < 0 ? `${formatMoney(-ahead)} behind` : "Level with yesterday"}
          </p>
        )}
      </dl>

      {empty ? (
        <div className="mt-4 grid min-h-[180px] flex-1 place-items-center rounded-[10px] border border-dashed border-white/[0.12] px-4 text-center text-[13.5px] text-[#A3A1B5]">
          No earnings today or yesterday yet. The lines fill in as conversions arrive.
        </div>
      ) : (
        <div className="relative mt-4 min-h-[200px] flex-1 select-none sm:min-h-[210px]">
          <div className="absolute inset-y-0 left-0 w-11" aria-hidden="true">
            {ticks.map((t) => (
              <span
                key={t}
                className="absolute right-2 -translate-y-1/2 text-[11.5px] tabular-nums text-[#A3A1B5]"
                style={{ top: `calc(6px + (100% - 30px) * ${1 - t / top})` }}
              >
                ${t}
              </span>
            ))}
          </div>
          <div className="absolute bottom-6 left-11 right-2 top-1.5">
            <div aria-hidden="true" className="absolute inset-0">
              {ticks.map((t) => (
                <span key={t} className={cn("absolute inset-x-0 border-t", t === 0 ? "border-white/[0.14]" : "border-white/[0.06]")} style={{ top: `${(1 - t / top) * 100}%` }} />
              ))}
            </div>
            <svg role="img" aria-label={summary} viewBox={`0 0 ${CW} ${CH}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
              <path d={lineY} fill="none" stroke="#8A889C" strokeWidth={2} strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
              <path d={lineT} fill="none" stroke="#8B6CFF" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8B6CFF] shadow-[0_0_0_4px_rgba(139,108,255,0.3)]"
              style={{ left: `${(xs[last] / CW) * 100}%`, top: `${(yT[last] / CH) * 100}%` }}
            />

            {at !== null && (
              <>
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-white/[0.18]" style={{ left: `${(xs[at] / CW) * 100}%` }} />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#8A889C] bg-[#0C0C12]"
                  style={{ left: `${(xs[at] / CW) * 100}%`, top: `${(yY[at] / CH) * 100}%` }}
                />
                {at <= last && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#8B6CFF] bg-white"
                    style={{ left: `${(xs[at] / CW) * 100}%`, top: `${(yT[at] / CH) * 100}%` }}
                  />
                )}
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-1 z-10 whitespace-nowrap rounded-[10px] border border-white/10 bg-[#13131B] px-3 py-2 text-[13px] tabular-nums text-[#ECEBF5] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]",
                    at > 14 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
                  )}
                  style={{ left: `${(xs[at] / CW) * 100}%` }}
                >
                  <p className="text-[#A3A1B5]">By {hourLabel(at)} UTC</p>
                  <p className="mt-1 flex items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-1.5"><span className="h-[3px] w-3 rounded-full bg-[#8B6CFF]" />Today</span>
                    <span className="font-semibold">{at <= last ? formatMoney(today[at]) : "Not yet"}</span>
                  </p>
                  <p className="mt-0.5 flex items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 border-t-2 border-dashed border-[#8A889C]" />Yesterday</span>
                    <span className="font-semibold">{formatMoney(yest[at])}</span>
                  </p>
                </div>
              </>
            )}

            <div
              tabIndex={0}
              role="group"
              aria-label="Today against yesterday chart. Use the left and right arrow keys to read each hour."
              className="absolute inset-0 cursor-crosshair rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#B9A9FF]/70"
              onPointerMove={pick}
              onPointerDown={pick}
              onPointerLeave={() => setActive(null)}
              onKeyDown={onKey}
              onBlur={() => setActive(null)}
            />
            <p className="sr-only" aria-live="polite">
              {at !== null ? `By ${hourLabel(at)} UTC: today ${at <= last ? formatMoney(today[at]) : "not yet"}, yesterday ${formatMoney(yest[at])}` : ""}
            </p>
          </div>
          <div className="absolute bottom-0 left-11 right-2 h-5 text-[11.5px] tabular-nums text-[#A3A1B5]" aria-hidden="true">
            {[0, 6, 12, 18, 24].map((k) => (
              <span key={k} className={cn("absolute top-0", k === 0 ? "" : k === 24 ? "-translate-x-full" : "-translate-x-1/2")} style={{ left: `${(k / 24) * 100}%` }}>
                {hourLabel(k)}
              </span>
            ))}
          </div>
        </div>
      )}
    </Surface>
  )
}

/* ------------------------------------------------------------------ */
/* Live conversions tape                                              */
/* ------------------------------------------------------------------ */

export type TapeItem = { id: number | string; offerName: string; payout: number; country: string; createdAt: string; status: string }

export function LiveTape({ items }: { items: TapeItem[] }) {
  const [times, setTimes] = useState<Record<string, string>>({})
  useEffect(() => {
    // Times are shown in the viewer's own clock, so they are filled in after load.
    // Today's conversions show the time; older ones show the day instead.
    const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
    const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
    const today = new Date().toDateString()
    setTimes(
      Object.fromEntries(
        items.map((i) => {
          const d = new Date(i.createdAt)
          return [String(i.id), d.toDateString() === today ? time.format(d) : date.format(d)]
        }),
      ),
    )
  }, [items])
  if (!items.length) return null

  const row = (copy: boolean) => (
    <span className="flex shrink-0" data-copy={copy || undefined} aria-hidden={copy || undefined}>
      {items.map((i) => (
        <span key={`${copy ? "b" : "a"}${i.id}`} className="mx-5 whitespace-nowrap text-[13.5px] tabular-nums text-[#CFCDE0]">
          {i.offerName}{" "}
          <b className={cn("font-semibold", i.status === "pending" ? "text-[#FFC857]" : "text-[#4BE3B0]")}>+{formatMoney(i.payout)}</b>
          {i.status === "pending" && <span className="sr-only"> in review</span>} <span className="text-[#A3A1B5]">{i.country}</span>{" "}
          <span className="text-[#A3A1B5]">{times[String(i.id)] ?? ""}</span>
        </span>
      ))}
    </span>
  )

  return (
    <section aria-label="Latest conversions" className="ob-tape-wrap flex h-11 min-w-0 items-center overflow-hidden rounded-[14px] border border-white/[0.09] bg-[#0C0C12]">
      <span className="flex h-full shrink-0 items-center gap-2 border-r border-white/[0.09] px-3.5 text-[13px] font-semibold text-[#4BE3B0]">
        <span aria-hidden="true" className="ob-live size-[7px] rounded-full bg-[#4BE3B0]" />
        <span className="max-sm:sr-only">Live conversions</span>
        <span aria-hidden="true" className="sm:hidden">Live</span>
      </span>
      <div className="ob-tape-mask min-w-0 flex-1 overflow-hidden">
        <div className="ob-tape" style={{ ["--ob-tape-s" as string]: `${Math.max(24, items.length * 7)}s` }}>
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Last 10 days, switching between earnings, clicks and conversions    */
/* ------------------------------------------------------------------ */

type Key = "earnings" | "clicks" | "conversions"
const KEYS: { key: Key; label: string }[] = [
  { key: "earnings", label: "Earnings" },
  { key: "clicks", label: "Clicks" },
  { key: "conversions", label: "Conversions" },
]

const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

export function PerformanceCard({ initial, className }: { initial?: HomeMetrics; className?: string }) {
  const m = useLiveMetrics(initial)
  const [key, setKey] = useState<Key>("earnings")
  const data = m.daily
  const total = useMemo(() => data.reduce((sum, d) => sum + (d[key] || 0), 0), [data, key])
  const shown = key === "earnings" ? formatMoney(total) : total.toLocaleString("en-US")
  const range = data.length ? `${dayLabel(data[0].day)} to ${dayLabel(data[data.length - 1].day)}` : ""

  return (
    <Surface className={cn("p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Label>Last 10 days</Label>
          <p className="mt-1.5 [overflow-wrap:anywhere] text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-white">{shown}</p>
          <p className="mt-1.5 text-[12.5px] text-[#A3A1B5]">
            {KEYS.find((k) => k.key === key)?.label}
            {range ? `, ${range} (UTC)` : ", no data yet"}
          </p>
        </div>
        <div role="group" aria-label="Chart metric" className="inline-flex max-w-full overflow-auto rounded-[10px] border border-white/10 p-[3px]">
          {KEYS.map((k) => (
            <button
              key={k.key}
              type="button"
              aria-pressed={key === k.key}
              onClick={() => setKey(k.key)}
              className={cn(
                "rounded-[7px] px-2.5 py-1.5 text-[13px] font-medium transition-colors sm:px-3",
                key === k.key ? "bg-[#8B6CFF]/25 text-white" : "text-[#A3A1B5] hover:text-white",
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>
      {data.length === 0 ? (
        <div className="mt-5 grid min-h-44 place-items-center rounded-[10px] border border-dashed border-white/[0.12] px-4 text-center text-[13.5px] text-[#A3A1B5]">
          Your chart will appear here once traffic is recorded.
        </div>
      ) : (
        <div className="mt-5 h-[200px] sm:h-[210px]">
          <AreaChart
            data={data.map((d) => ({ key: d.day, value: d[key] || 0 }))}
            name={KEYS.find((k) => k.key === key)?.label ?? ""}
            wholeNumbers={key !== "earnings"}
            formatKey={dayLabel}
            formatTick={(v) => (key === "earnings" ? `$${v}` : v.toLocaleString("en-US"))}
            formatValue={(v) => (key === "earnings" ? formatMoney(v) : v.toLocaleString("en-US"))}
          />
        </div>
      )}
    </Surface>
  )
}
