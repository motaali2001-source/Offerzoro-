import type { ComponentType, ReactNode } from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

/** Flat color tones: a soft background with a matching icon/text color. */
export const TONES = {
  violet: { soft: "bg-[#F2F0FF]", text: "text-[#4C2EE6]", solid: "bg-[#5B3DF5]", hex: "#5B3DF5", tile: "bg-[#F2F0FF] text-[#4C2EE6]", ledge: "#5B3DF5" },
  candy: { soft: "bg-[#FDECF5]", text: "text-[#BE185D]", solid: "bg-[#EC4899]", hex: "#EC4899", tile: "bg-[#FDECF5] text-[#BE185D]", ledge: "#EC4899" },
  coin: { soft: "bg-[#FEF5E2]", text: "text-[#9A5B00]", solid: "bg-[#F59E0B]", hex: "#F59E0B", tile: "bg-[#FEF5E2] text-[#9A5B00]", ledge: "#F59E0B" },
  mint: { soft: "bg-[#E7F8F1]", text: "text-[#047857]", solid: "bg-[#10B981]", hex: "#10B981", tile: "bg-[#E7F8F1] text-[#047857]", ledge: "#10B981" },
  sky: { soft: "bg-[#E6F5FD]", text: "text-[#0369A1]", solid: "bg-[#0EA5E9]", hex: "#0EA5E9", tile: "bg-[#E6F5FD] text-[#0369A1]", ledge: "#0EA5E9" },
  sun: { soft: "bg-[#FEF0E6]", text: "text-[#C2410C]", solid: "bg-[#F97316]", hex: "#F97316", tile: "bg-[#FEF0E6] text-[#C2410C]", ledge: "#F97316" },
} as const

export type Tone = keyof typeof TONES

/** A small square icon chip. */
export function IconTile({ icon: TileIcon, tone = "violet", size = "md", className }: { icon: Icon; tone?: Tone; size?: "sm" | "md" | "lg"; className?: string }) {
  const dims = size === "sm" ? "h-8 w-8 rounded-lg [&_svg]:h-4 [&_svg]:w-4" : size === "lg" ? "h-12 w-12 rounded-xl [&_svg]:h-6 [&_svg]:w-6" : "h-10 w-10 rounded-lg [&_svg]:h-5 [&_svg]:w-5"
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", dims, TONES[tone].tile, className)}>
      <TileIcon />
    </span>
  )
}

/** A KPI card: label, value and an optional hint. */
export function StatTile({
  icon,
  tone = "violet",
  label,
  value,
  hint,
}: {
  icon?: Icon
  tone?: Tone
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
}) {
  return (
    <div className="min-w-0 rounded-xl border border-[#E8EAF0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] font-medium text-[#5F6479]">{label}</p>
        {icon && <IconTile icon={icon} tone={tone} size="sm" />}
      </div>
      <p className="mt-2 truncate text-[24px] font-semibold tracking-[-0.02em] tabular-nums text-[#0F1222]">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[12.5px] text-[#5F6479]">{hint}</p>}
    </div>
  )
}

/** A thin progress bar with an optional label row. */
export function XpBar({
  value,
  max,
  label,
  right,
  ticks = [],
  className,
  onDark = false,
  fill = "fun",
}: {
  value: number
  max: number
  label?: ReactNode
  right?: ReactNode
  ticks?: number[]
  className?: string
  onDark?: boolean
  fill?: "fun" | "coin" | "mint"
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  const fillClass = fill === "mint" ? "bg-[#10B981]" : fill === "coin" ? "bg-[#F59E0B]" : "bg-[#5B3DF5]"
  return (
    <div className={cn("w-full", className)}>
      {(label || right) && (
        <div className={cn("mb-2 flex items-baseline justify-between gap-3 text-[13px]", onDark ? "text-white/70" : "text-[#5F6479]")}>
          <span>{label}</span>
          <span className={cn("font-medium tabular-nums", onDark ? "text-white" : "text-[#0F1222]")}>{right}</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        className={cn("relative h-2 w-full overflow-hidden rounded-full", onDark ? "bg-white/15" : "bg-[#EDEFF3]")}
      >
        <div className={cn("h-full rounded-full transition-[width] duration-700", onDark ? "bg-white" : fillClass)} style={{ width: `${pct}%` }} />
        {ticks.map((t) =>
          t > 0 && t < max ? (
            <span key={t} aria-hidden="true" className="absolute top-0 h-full w-px bg-white/80" style={{ left: `${(t / max) * 100}%` }} />
          ) : null,
        )}
      </div>
    </div>
  )
}

/** An achievement badge (kept for compatibility; renders as a quiet chip). */
export function Medal({ icon: MedalIcon, tone = "violet", title, caption, earned }: { icon: Icon; tone?: Tone; title: string; caption: string; earned: boolean }) {
  return (
    <div className={cn("flex flex-col items-center text-center", !earned && "opacity-50")}>
      <IconTile icon={MedalIcon} tone={earned ? tone : "violet"} size="lg" className={cn(!earned && "bg-[#F2F3F7] text-[#8A8FA3]")} />
      <p className="mt-2 text-[12.5px] font-medium leading-tight text-[#0F1222]">{title}</p>
      <p className="mt-0.5 text-[11.5px] leading-tight text-[#5F6479]">{caption}</p>
    </div>
  )
}

/** A setup checklist row. */
export function QuestRow({
  done,
  title,
  text,
  action,
  index,
}: {
  done: boolean
  title: ReactNode
  text?: ReactNode
  action?: ReactNode
  index?: number
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold",
          done ? "bg-[#10B981] text-white" : "border border-[#D3D7E1] bg-white text-[#5F6479]",
        )}
      >
        {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[14px] font-medium", done ? "text-[#5F6479] line-through decoration-[#C9CDD8]" : "text-[#0F1222]")}>{title}</p>
        {text && !done && <p className="truncate text-[12.5px] text-[#5F6479]">{text}</p>}
      </div>
      {!done && action}
    </div>
  )
}

/** A quiet empty state. */
export function FunEmpty({ icon: EmptyIcon, title, text, action, className }: { icon: Icon; title: string; text: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <IconTile icon={EmptyIcon} tone="violet" size="lg" />
      <p className="mt-4 text-[15px] font-semibold text-[#0F1222]">{title}</p>
      <p className="mt-1 max-w-sm text-[13.5px] leading-relaxed text-[#5F6479]">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
