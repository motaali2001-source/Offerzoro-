import type { ReactNode } from "react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface MetricCardProps {
  title: string
  value: string
  trend?: number
  icon?: ReactNode
  color?: "blue" | "green" | "purple" | "orange"
  timeData?: {
    today: number | string
    yesterday: number | string
    lastMonth: number | string
  }
  sparklineData?: number[]
}

const TONES = {
  blue: { chip: "bg-sky-50 text-sky-600", stroke: "#0EA5E9", fill: "rgba(14,165,233,0.14)" },
  green: { chip: "bg-emerald-50 text-emerald-600", stroke: "#10B981", fill: "rgba(16,185,129,0.14)" },
  purple: { chip: "bg-[#EAE6FF] text-[#5B4BF0]", stroke: "#6C5CFF", fill: "rgba(108,92,255,0.16)" },
  orange: { chip: "bg-amber-50 text-amber-600", stroke: "#F59E0B", fill: "rgba(245,158,11,0.14)" },
}

function toLabel(title: string) {
  // Old callers pass ALL CAPS titles; show them in sentence case.
  return title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title
}

/** Smooth area sparkline drawn as an SVG, sized by its container (no layout jump). */
function Sparkline({ data, stroke, fill }: { data: number[]; stroke: string; fill: string }) {
  if (data.length < 2) return <div className="h-12" />
  const w = 120
  const h = 40
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const range = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / range) * (h - 6)] as const)
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
  const area = `${line} L${w},${h} L0,${h} Z`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-12 w-full" aria-hidden="true">
      <path d={area} fill={fill} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function PublisherMetricCard({
  title,
  value,
  trend,
  icon,
  color = "blue",
  timeData,
  sparklineData = [],
}: MetricCardProps) {
  const tone = TONES[color]
  const up = (trend ?? 0) >= 0
  return (
    <div className="min-w-0 rounded-[22px] bg-white p-4 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_1px_2px_rgba(11,10,31,0.04),0_14px_34px_-30px_rgba(11,10,31,0.35)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12.5px] font-medium text-[#6B6A80]">{toLabel(title)}</span>
        {icon && <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl [&_svg]:h-4 [&_svg]:w-4", tone.chip)}>{icon}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <p className="truncate text-[24px] font-semibold leading-tight tracking-[-0.035em] tabular-nums text-[#0B0A1F] sm:text-[28px]">{value}</p>
        {trend !== undefined && (
          <span
            className={cn(
              "mb-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums",
              up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
            )}
          >
            {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(trend).toFixed(1)}%
          </span>
        )}
      </div>
      <div className="mt-2">
        <Sparkline data={sparklineData} stroke={tone.stroke} fill={tone.fill} />
      </div>
      {timeData && (
        <dl className="mt-3 grid grid-cols-3 gap-1 border-t border-[#0B0A1F]/[0.06] pt-3 text-[12px]">
          {[
            ["Today", timeData.today],
            ["Yesterday", timeData.yesterday],
            ["30 days", timeData.lastMonth],
          ].map(([k, v]) => (
            <div key={k as string} className="min-w-0">
              <dt className="truncate text-[#0B0A1F]/45">{k}</dt>
              <dd className="mt-0.5 truncate font-semibold tabular-nums text-[#0B0A1F]">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
