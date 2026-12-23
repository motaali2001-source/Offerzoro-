"use client"

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react"
import { cn } from "@/lib/utils"

/**
 * A small area chart drawn as plain SVG: one series, axis labels, and a
 * tooltip that follows the pointer (or the arrow keys). It replaces a charting
 * library that added about 400 KB of JavaScript to the panel home page.
 */

export type AreaPoint = { key: string; value: number }

const W = 1000
const H = 200

/** A smooth line through the points that never overshoots them (monotone cubic). */
export function smoothPath(xs: number[], ys: number[]): string {
  const n = xs.length
  if (!n) return ""
  if (n === 1) return `M${xs[0]},${ys[0]}`
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx.push(xs[i + 1] - xs[i])
    slope.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  }
  const t: number[] = new Array(n)
  t[0] = slope[0]
  t[n - 1] = slope[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      t[i] = 0
    } else {
      const w1 = 2 * dx[i] + dx[i - 1]
      const w2 = dx[i] + 2 * dx[i - 1]
      t[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i])
    }
  }
  let d = `M${xs[0]},${ys[0]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += ` C${xs[i] + h},${ys[i] + h * t[i]} ${xs[i + 1] - h},${ys[i + 1] - h * t[i + 1]} ${xs[i + 1]},${ys[i + 1]}`
  }
  return d
}

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten. */
export function niceTicks(max: number, wholeNumbers: boolean): number[] {
  if (!(max > 0)) return [0, 1]
  const rough = max / 4
  const power = Math.pow(10, Math.floor(Math.log10(rough)))
  const unit = rough / power
  let step = (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * power
  if (wholeNumbers) step = Math.max(1, Math.ceil(step))
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(Math.round(v * 1e6) / 1e6)
  return ticks
}

export function AreaChart({
  data,
  name,
  formatValue,
  formatTick,
  formatKey,
  wholeNumbers = false,
  className,
}: {
  data: AreaPoint[]
  /** What the line shows, for the tooltip and screen readers ("Earnings"). */
  name: string
  formatValue: (v: number) => string
  formatTick: (v: number) => string
  formatKey: (key: string) => string
  wholeNumbers?: boolean
  className?: string
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const [active, setActive] = useState<number | null>(null)
  const n = data.length

  const { ticks, top, xs, ys, line, area } = useMemo(() => {
    const max = Math.max(0, ...data.map((d) => d.value || 0))
    const ticks = niceTicks(max, wholeNumbers)
    const top = ticks[ticks.length - 1] || 1
    const xs = data.map((_, i) => (n > 1 ? (i / (n - 1)) * W : W / 2))
    const ys = data.map((d) => H - ((d.value || 0) / top) * H)
    const line = smoothPath(xs, ys)
    const area = line ? `${line} L${xs[n - 1]},${H} L${xs[0]},${H} Z` : ""
    return { ticks, top, xs, ys, line, area }
  }, [data, n, wholeNumbers])

  if (!n) return null

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / Math.max(1, box.width)))
    setActive(Math.round(ratio * (n - 1)))
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault()
      const step = e.key === "ArrowRight" ? 1 : -1
      setActive((i) => (i === null ? (step > 0 ? 0 : n - 1) : Math.min(n - 1, Math.max(0, i + step))))
    } else if (e.key === "Escape") {
      setActive(null)
    }
  }

  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0)
  const summary = `${name} for ${formatKey(data[0].key)} to ${formatKey(data[n - 1].key)}. Highest ${formatValue(data[peak].value)} on ${formatKey(data[peak].key)}; latest ${formatValue(data[n - 1].value)}.`
  const at = active === null ? null : { x: (xs[active] / W) * 100, y: (ys[active] / H) * 100, point: data[active] }
  // Every third day label on narrow screens (counting back from today), so they never collide.
  const crowded = n > 6

  return (
    <div className={cn("relative h-full w-full select-none", className)}>
      <div className="absolute inset-y-0 left-0 w-11" aria-hidden="true">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-2 -translate-y-1/2 text-[11.5px] tabular-nums text-[#A3A1B5]"
            style={{ top: `calc(6px + (100% - 30px) * ${1 - t / top})` }}
          >
            {formatTick(t)}
          </span>
        ))}
      </div>

      <div className="absolute bottom-6 left-11 right-1.5 top-1.5">
        <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B6CFF" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#8B6CFF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${id}-fill)`} />
          <path d={line} fill="none" stroke="#8B6CFF" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>

        {at && (
          <>
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-white/[0.18]" style={{ left: `${at.x}%` }} />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#8B6CFF] bg-white"
              style={{ left: `${at.x}%`, top: `${at.y}%` }}
            />
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-1 z-10 whitespace-nowrap rounded-[10px] border border-white/10 bg-[#13131B] px-3 py-2 text-[13px] text-[#ECEBF5] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]",
                at.x > 60 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
              )}
              style={{ left: `${at.x}%` }}
            >
              <p className="text-[#A3A1B5]">{formatKey(at.point.key)}</p>
              <p className="mt-0.5 font-semibold tabular-nums">
                {name}: {formatValue(at.point.value)}
              </p>
            </div>
          </>
        )}

        <div
          tabIndex={0}
          role="group"
          aria-label={`${name} chart. Use the left and right arrow keys to read each day.`}
          className="absolute inset-0 cursor-crosshair rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#B9A9FF]/70"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        />
        <p className="sr-only" aria-live="polite">
          {at ? `${formatKey(at.point.key)}: ${formatValue(at.point.value)}` : ""}
        </p>
      </div>

      <div className="absolute bottom-0 left-11 right-1.5 h-5" aria-hidden="true">
        {data.map((d, i) => (
          <span
            key={d.key}
            className={cn(
              "absolute top-0 whitespace-nowrap text-[11.5px] text-[#A3A1B5]",
              i === 0 ? "translate-x-0" : "-translate-x-1/2",
              crowded && (n - 1 - i) % 3 !== 0 && "max-sm:hidden",
            )}
            style={{ left: `${(xs[i] / W) * 100}%` }}
          >
            {formatKey(d.key)}
          </span>
        ))}
      </div>
    </div>
  )
}
