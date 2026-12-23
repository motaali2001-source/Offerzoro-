"use client"

import { useMemo, useRef, useState } from "react"
import type { DayRow } from "@/lib/admin/money"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

// Revenue per day, split into what publishers earned and what you kept.
// Two hues checked for colour-blind separation on a white surface.
export const EARNINGS_COLOR = "#6E5CE6"
export const MARGIN_COLOR = "#14A38B"

const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" })

function niceMax(v: number) {
  if (v <= 0) return 10
  const p = 10 ** Math.floor(Math.log10(v))
  const steps = [1, 2, 2.5, 5, 10]
  return (steps.find((s) => s * p >= v) ?? 10) * p
}

export function MoneyChart({ days, height = 220, className }: { days: DayRow[]; height?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ i: number; x: number } | null>(null)
  const max = useMemo(() => niceMax(Math.max(0, ...days.map((d) => d.revenue))), [days])
  const ticks = [0, max / 2, max]
  const labelEvery = days.length > 45 ? 14 : days.length > 20 ? 7 : days.length > 10 ? 2 : 1
  const totals = days.reduce((s, d) => ({ earnings: s.earnings + d.earnings, margin: s.margin + d.margin }), { earnings: 0, margin: 0 })
  const t = tip ? days[tip.i] : null

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] text-[#A3A1B5]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: EARNINGS_COLOR }} /> Publisher earnings{" "}
          <span className="font-semibold tabular-nums text-[#ECEBF5]">{formatMoney(totals.earnings)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: MARGIN_COLOR }} /> Your margin{" "}
          <span className="font-semibold tabular-nums text-[#ECEBF5]">{formatMoney(totals.margin)}</span>
        </span>
        <span className="text-[#8A889C]">Approved conversions only</span>
      </div>

      <div className="flex gap-2">
        <div className="flex shrink-0 flex-col justify-between pb-5 text-right text-[11px] tabular-nums text-[#8A889C]" style={{ height }} aria-hidden="true">
          {[...ticks].reverse().map((v) => (
            <span key={v}>{formatMoney(v).replace(".00", "")}</span>
          ))}
        </div>
        <div ref={box} className="relative min-w-0 flex-1" onPointerLeave={() => setTip(null)}>
          <div className="relative" style={{ height: height - 20 }}>
            {ticks.map((v) => (
              <span key={v} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-white/[0.08]" style={{ bottom: `${(v / max) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]" role="list" aria-label="Revenue by day">
              {days.map((d, i) => {
                const eh = (d.earnings / max) * 100
                const mh = (Math.max(d.margin, 0) / max) * 100
                return (
                  <button
                    key={d.day}
                    type="button"
                    role="listitem"
                    aria-label={`${fmtDay(d.day, { month: "long", day: "numeric" })}: revenue ${formatMoney(d.revenue)}, publisher earnings ${formatMoney(d.earnings)}, your margin ${formatMoney(d.margin)}`}
                    onPointerEnter={(e) => {
                      const r = box.current?.getBoundingClientRect()
                      const b = e.currentTarget.getBoundingClientRect()
                      if (r) setTip({ i, x: b.left - r.left + b.width / 2 })
                    }}
                    onFocus={(e) => {
                      const r = box.current?.getBoundingClientRect()
                      const b = e.currentTarget.getBoundingClientRect()
                      if (r) setTip({ i, x: b.left - r.left + b.width / 2 })
                    }}
                    onBlur={() => setTip(null)}
                    className={cn("group flex h-full min-w-0 flex-1 flex-col justify-end gap-[2px] rounded-t-[4px] outline-none focus-visible:ring-2 focus-visible:ring-[#8B6CFF]/40", tip?.i === i && "bg-[#8B6CFF]/[0.12]")}
                  >
                    {mh > 0 && <span className="w-full rounded-t-[4px]" style={{ height: `${mh}%`, background: MARGIN_COLOR }} />}
                    {eh > 0 && <span className={cn("w-full", mh > 0 ? "" : "rounded-t-[4px]")} style={{ height: `${eh}%`, background: EARNINGS_COLOR }} />}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mt-1.5 flex h-[14px] gap-[2px] text-[10.5px] text-[#8A889C]" aria-hidden="true">
            {days.map((d, i) => (
              <span key={d.day} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
                {i % labelEvery === 0 ? fmtDay(d.day, { month: "short", day: "numeric" }) : ""}
              </span>
            ))}
          </div>

          {t && tip && (
            <div
              role="tooltip"
              className="pointer-events-none absolute top-0 z-10 w-[190px] -translate-x-1/2 rounded-xl border border-white/[0.1] bg-[#0C0C12] p-3 text-[12.5px] shadow-[0_12px_32px_-12px_rgba(15,18,34,0.35)]"
              style={{ left: Math.min(Math.max(tip.x, 95), (box.current?.clientWidth ?? 200) - 95) }}
            >
              <p className="font-semibold tabular-nums text-[#ECEBF5]">{formatMoney(t.revenue)} revenue</p>
              <p className="text-[#8A889C]">{fmtDay(t.day, { weekday: "short", month: "short", day: "numeric" })}</p>
              <dl className="mt-2 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1.5 text-[#A3A1B5]">
                    <span className="h-2 w-2 rounded-[2px]" style={{ background: EARNINGS_COLOR }} /> Publishers
                  </dt>
                  <dd className="tabular-nums text-[#ECEBF5]">{formatMoney(t.earnings)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1.5 text-[#A3A1B5]">
                    <span className="h-2 w-2 rounded-[2px]" style={{ background: MARGIN_COLOR }} /> Your margin
                  </dt>
                  <dd className="tabular-nums text-[#ECEBF5]">{formatMoney(t.margin)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-1">
                  <dt className="text-[#A3A1B5]">Conversions · clicks</dt>
                  <dd className="tabular-nums text-[#ECEBF5]">
                    {t.conversions} · {t.clicks}
                  </dd>
                </div>
                {t.pendingRevenue > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#A3A1B5]">Pending revenue</dt>
                    <dd className="tabular-nums text-[#FFC857]">{formatMoney(t.pendingRevenue)}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
