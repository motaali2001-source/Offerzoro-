"use client"

import { useState } from "react"
import type { ReversalReport } from "@/lib/reversals/report"
import { formatMoney } from "@/lib/money"

const day = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

/** Each column is one conversion day in IST. A native slider gives touch and keyboard access even at 90 days. */
export function ChargebackTrend({ trend }: { trend: ReversalReport["trend"] }) {
  const [amounts, setAmounts] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  if (!trend.length) return null
  const bars = trend.map((d) => ({
    ...d,
    cb: amounts ? d.chargebackAmount : d.chargebacks,
    rejected: amounts ? d.rejectedAmount : d.bad - d.chargebacks,
  }))
  const peak = bars.reduce((best, d, i) => d.cb + d.rejected > bars[best].cb + bars[best].rejected ? i : best, 0)
  const max = bars[peak].cb + bars[peak].rejected
  const index = Math.min(selected ?? peak, bars.length - 1)
  const item = bars[index]
  const show = (n: number) => amounts ? formatMoney(n) : n.toLocaleString("en-US")
  const summary = `${day(item.day)} · ${show(item.cb)} chargebacks · ${show(item.rejected)} rejected`
  return (
    <div className="oz-trend">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-[13px] font-medium">
          <span data-outcome="chargeback">Chargebacks</span>
          <span data-outcome="rejected">Rejected</span>
        </div>
        <div className="oz-switch" role="group" aria-label="Trend metric">
          {["Count", "Payout value"].map((label, i) =>
            <button key={label} type="button" aria-pressed={amounts === Boolean(i)} onClick={() => setAmounts(Boolean(i))}>{label}</button>)}
        </div>
      </div>
      {max > 0 ? (
        <>
          <div className="oz-plot" key={String(amounts)}>
            <div aria-hidden="true" className="oz-bars">
              {bars.map((d, i) => (
                <div key={d.day} data-selected={index === i}>
                  <i data-outcome="rejected" style={{height: `${100 * d.rejected / max}%`}} />
                  <i data-outcome="chargeback" style={{height: `${100 * d.cb / max}%`}} />
                </div>
              ))}
            </div>
            <input type="range" min={0} max={bars.length - 1} value={index} aria-label="Explore daily outcomes" aria-valuetext={summary}
              onChange={(event) => setSelected(Number(event.currentTarget.value))}
              onPointerMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                if (event.pointerType === "mouse") setSelected(Math.min(bars.length - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * bars.length))))
              }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-oz-muted">
            <span>{day(bars[0].day)}</span><span>Peak {show(max)}</span><span>{day(bars[bars.length - 1].day)}</span>
          </div>
          <p className="mt-4 text-sm font-semibold tabular-nums">{summary}</p>
          <p className="mt-1 text-xs text-oz-muted">{item.conversions.toLocaleString("en-US")} conversions · {formatMoney(item.lost)} affected · Move across the chart to inspect a day</p>
        </>
      ) : <p className="py-10 text-center text-sm text-oz-muted">No {amounts ? "affected payouts" : "chargebacks or rejections"} in this period.</p>}
    </div>
  )
}
