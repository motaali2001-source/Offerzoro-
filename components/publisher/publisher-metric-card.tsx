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
  blue: { tile: "bg-[linear-gradient(135deg,#5AD0FF,#1592D6)]", ledge: "#0E70A8", stroke: "#1592D6", fill: "rgba(35,181,242,0.18)" },
  green: { tile: "bg-[linear-gradient(135deg,#3BD9A4,#0E9F72)]", ledge: "#0A7A57", stroke: "#12B886", fill: "rgba(18,184,134,0.18)" },
  purple: { tile: "bg-[linear-gradient(135deg,#8F74FF,#5537EE)]", ledge: "#3F25C9", stroke: "#6A4CFF", fill: "rgba(106,76,255,0.18)" },
  orange: { tile: "bg-[linear-gradient(135deg,#FFB86B,#FF7A1A)]", ledge: "#C85A00", stroke: "#FF8A34", fill: "rgba(255,138,52,0.18)" },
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
      <path d={line} fill="none" stroke={stroke} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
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
    <div className="min-w-0 rounded-[24px] border-2 border-[#EEE9FD] bg-white p-4 shadow-[0_4px_0_#EEE9FD] transition-transform hover:-translate-y-0.5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#1C1442]/50">{toLabel(title)}</span>
        {icon && (
          <span
            className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white [&_svg]:h-[18px] [&_svg]:w-[18px]", tone.tile)}
            style={{ boxShadow: `0 3px 0 ${tone.ledge}, inset 0 1px 0 rgba(255,255,255,0.35)` }}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <p className="truncate font-display text-[26px] font-semibold leading-tight tabular-nums text-[#1C1442] sm:text-[30px]">{value}</p>
        {trend !== undefined && (
          <span
            className={cn(
              "mb-1 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11.5px] font-extrabold tabular-nums",
              up ? "bg-[#E3FBF1] text-[#067A55]" : "bg-[#FFE4EC] text-[#BE123C]",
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
        <dl className="mt-3 grid grid-cols-3 gap-1 border-t-2 border-dashed border-[#EEE9FD] pt-3 text-[12px]">
          {[
            ["Today", timeData.today],
            ["Yesterday", timeData.yesterday],
            ["30 days", timeData.lastMonth],
          ].map(([k, v]) => (
            <div key={k as string} className="min-w-0">
              <dt className="truncate font-bold text-[#1C1442]/45">{k}</dt>
              <dd className="mt-0.5 truncate font-extrabold tabular-nums text-[#1C1442]">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
