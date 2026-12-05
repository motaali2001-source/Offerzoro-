import type { ComponentType, ReactNode } from "react"
import { Check, Lock } from "lucide-react"
import { cn } from "@/lib/utils"

type Icon = ComponentType<{ className?: string }>

/** Colour families used for icon tiles, medals and stat cards. */
export const TONES = {
  violet: { tile: "bg-[linear-gradient(135deg,#8F74FF,#5537EE)]", soft: "bg-[#EFEAFE]", text: "text-[#5537EE]", ledge: "#3F25C9" },
  candy: { tile: "bg-[linear-gradient(135deg,#FF7AB8,#E62F86)]", soft: "bg-[#FFE6F2]", text: "text-[#C21C6E]", ledge: "#B01868" },
  coin: { tile: "bg-[linear-gradient(135deg,#FFD84D,#F59E0B)]", soft: "bg-[#FFF3C4]", text: "text-[#9A5600]", ledge: "#C77C00" },
  mint: { tile: "bg-[linear-gradient(135deg,#3BD9A4,#0E9F72)]", soft: "bg-[#DCFBEF]", text: "text-[#067A55]", ledge: "#0A7A57" },
  sky: { tile: "bg-[linear-gradient(135deg,#5AD0FF,#1592D6)]", soft: "bg-[#E0F5FF]", text: "text-[#0B6FA8]", ledge: "#0E70A8" },
  sun: { tile: "bg-[linear-gradient(135deg,#FFB067,#F26A1B)]", soft: "bg-[#FFEBDD]", text: "text-[#B44A0B]", ledge: "#C2510F" },
} as const
export type Tone = keyof typeof TONES

/** Rounded gradient square holding an icon, with a small 3D ledge. */
export function IconTile({ icon: TileIcon, tone = "violet", size = "md", className }: { icon: Icon; tone?: Tone; size?: "sm" | "md" | "lg"; className?: string }) {
  const t = TONES[tone]
  const dims = size === "sm" ? "h-9 w-9 rounded-xl [&_svg]:h-[18px] [&_svg]:w-[18px]" : size === "lg" ? "h-14 w-14 rounded-[18px] [&_svg]:h-7 [&_svg]:w-7" : "h-11 w-11 rounded-2xl [&_svg]:h-[22px] [&_svg]:w-[22px]"
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center text-white", t.tile, dims, className)}
      style={{ boxShadow: `0 3px 0 ${t.ledge}, inset 0 1px 0 rgba(255,255,255,0.35)` }}
    >
      <TileIcon />
    </span>
  )
}

/** Big friendly number card. */
export function StatTile({
  icon,
  tone = "violet",
  label,
  value,
  hint,
  className,
}: {
  icon: Icon
  tone?: Tone
  label: string
  value: ReactNode
  hint?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3 rounded-[24px] border-2 border-[#EEE9FD] bg-white p-4 shadow-[0_4px_0_#EEE9FD] sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-extrabold uppercase tracking-[0.06em] text-[#1C1442]/50">{label}</span>
        <IconTile icon={icon} tone={tone} size="sm" />
      </div>
      <div className="font-display text-[28px] font-semibold leading-none tracking-[-0.01em] text-[#1C1442] tabular-nums sm:text-[32px]">{value}</div>
      {hint ? <div className="text-[13px] font-semibold text-[#6B6589]">{hint}</div> : null}
    </div>
  )
}

/** Gradient progress bar with an optional label row and milestone ticks. */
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
  /** White track and gold fill, for gradient banners. */
  onDark?: boolean
  fill?: "fun" | "coin" | "mint"
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  const fillClass =
    onDark || fill === "coin"
      ? "bg-[linear-gradient(90deg,#FFE680,#FFC024_55%,#FF9F1C)]"
      : fill === "mint"
        ? "bg-[linear-gradient(90deg,#5AE8B8,#12B886)]"
        : "bg-[linear-gradient(90deg,#7C5CFF,#C43DFF_60%,#FF4D9D)]"
  return (
    <div className={cn("w-full", className)}>
      {(label || right) && (
        <div className={cn("mb-2 flex items-baseline justify-between gap-3 text-[13.5px] font-bold", onDark ? "text-white/80" : "text-[#1C1442]/70")}>
          <span>{label}</span>
          <span className={cn("tabular-nums", onDark ? "text-white" : "text-[#1C1442]")}>{right}</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        className={cn(
          "relative h-4 w-full overflow-hidden rounded-full",
          onDark ? "bg-white/20 shadow-[inset_0_2px_0_rgba(0,0,0,0.12)]" : "bg-[#EFEAFE] shadow-[inset_0_2px_0_rgba(28,20,66,0.06)]",
        )}
      >
        <div
          className={cn("fun-sheen h-full rounded-full transition-[width] duration-700", fillClass)}
          style={{ width: `${pct}%`, minWidth: pct > 0 ? "1rem" : undefined }}
        />
        {ticks.map((t) => (
          <span
            key={t}
            aria-hidden="true"
            className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80"
            style={{ left: `${Math.min(100, (t / max) * 100)}%` }}
          />
        ))}
      </div>
    </div>
  )
}

/** Achievement medal: bright when earned, grey with a lock when not. */
export function Medal({ icon: MedalIcon, tone = "violet", title, caption, earned }: { icon: Icon; tone?: Tone; title: string; caption: string; earned: boolean }) {
  const t = TONES[tone]
  return (
    <div className={cn("flex flex-col items-center gap-2 text-center", !earned && "opacity-70")}>
      <span
        className={cn(
          "relative flex h-16 w-16 items-center justify-center rounded-full text-white [&_svg]:h-7 [&_svg]:w-7",
          earned ? t.tile : "bg-[#E9E5F7] text-[#1C1442]/30",
        )}
        style={{ boxShadow: earned ? `0 4px 0 ${t.ledge}, inset 0 2px 0 rgba(255,255,255,0.4)` : "0 4px 0 #D9D3EE" }}
      >
        <MedalIcon />
        <span
          className={cn(
            "absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-white [&_svg]:h-3 [&_svg]:w-3",
            earned ? "bg-[#12B886]" : "bg-[#ABA5C6]",
          )}
        >
          {earned ? <Check /> : <Lock />}
        </span>
      </span>
      <div>
        <p className="text-[13px] font-extrabold leading-tight text-[#1C1442]">{title}</p>
        <p className="mt-0.5 text-[11.5px] font-semibold leading-tight text-[#6B6589]">{caption}</p>
      </div>
    </div>
  )
}

/** One step of a checklist: done steps get a green check, the next step a call to action. */
export function QuestRow({
  done,
  title,
  text,
  action,
  index,
}: {
  done: boolean
  title: string
  text: string
  action?: ReactNode
  index: number
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[20px] border-2 p-3 sm:gap-4 sm:p-4",
        done ? "border-[#C9F2E1] bg-[#F1FCF7]" : "border-[#EEE9FD] bg-white",
      )}
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[17px] font-semibold",
          done ? "bg-[#12B886] text-white shadow-[0_3px_0_#0A7A57]" : "bg-[#EFEAFE] text-[#5537EE] shadow-[0_3px_0_#DCD2FD]",
        )}
      >
        {done ? <Check className="h-5 w-5" /> : index}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[15px] font-extrabold", done ? "text-[#067A55]" : "text-[#1C1442]")}>{title}</p>
        <p className="mt-0.5 text-[13px] font-semibold text-[#6B6589]">{text}</p>
      </div>
      {!done && action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/** Friendly empty state with floating coins. */
export function FunEmpty({ icon: EmptyIcon, title, text, action, className }: { icon: Icon; title: string; text: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("relative flex flex-col items-center overflow-hidden rounded-[26px] border-2 border-dashed border-[#E1D8FF] bg-[#FBFAFF] px-6 py-12 text-center", className)}>
      <span aria-hidden="true" className="fun-float absolute left-[14%] top-6 h-4 w-4 rounded-full bg-[#FFC024] opacity-80" />
      <span aria-hidden="true" className="fun-float-slow absolute right-[16%] top-10 h-3 w-3 rounded-full bg-[#FF4D9D] opacity-70" />
      <span aria-hidden="true" className="fun-float absolute bottom-8 left-[22%] h-2.5 w-2.5 rounded-full bg-[#23B5F2] opacity-70 [animation-delay:-2s]" />
      <IconTile icon={EmptyIcon} tone="violet" size="lg" />
      <p className="mt-5 font-display text-[20px] font-semibold text-[#1C1442]">{title}</p>
      <p className="mt-1.5 max-w-sm text-[14px] font-semibold leading-relaxed text-[#6B6589]">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}
