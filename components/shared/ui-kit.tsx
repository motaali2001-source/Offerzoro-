import type { ComponentType, ReactNode } from "react"
import { Coin } from "@/components/fun/coin"
import { cn } from "@/lib/utils"

type IconType = ComponentType<{ className?: string }>

/* ------------------------------------------------------------------ */
/* Page hero: the bright, playful banner every portal and admin page  */
/* opens with                                                          */
/* ------------------------------------------------------------------ */

/** Floating coins and bubbles in the top-right corner of a hero. */
function HeroConfetti({ compact }: { compact: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <span className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <span className="absolute right-24 top-[-30px] h-24 w-24 rounded-full bg-[#FFC024]/25" />
      <span className="absolute -bottom-20 right-1/3 h-40 w-40 rounded-full bg-[#FF4D9D]/30 blur-2xl" />
      <span className="fun-float absolute right-8 top-6 hidden sm:block [--fun-rot:-12deg]">
        <Coin className={compact ? "h-9 w-9" : "h-12 w-12"} />
      </span>
      <span className="fun-float-slow absolute right-28 top-14 hidden md:block [--fun-rot:14deg] [animation-delay:-3s]">
        <Coin className={compact ? "h-6 w-6" : "h-8 w-8"} />
      </span>
      <span className="absolute right-[18%] top-5 hidden h-2.5 w-2.5 rotate-45 rounded-[3px] bg-[#FFE680] lg:block" />
      <span className="absolute right-[12%] bottom-6 hidden h-2 w-2 rounded-full bg-white/70 lg:block" />
      <span className="absolute right-[30%] bottom-10 hidden h-3 w-3 rotate-12 rounded-[4px] bg-[#7DF2C7]/80 lg:block" />
    </div>
  )
}

export function PageHero({
  eyebrow,
  kicker,
  icon: Icon,
  title,
  description,
  actions,
  children,
  size = "default",
  className,
}: {
  eyebrow?: ReactNode
  /** Free-form line above the title (e.g. breadcrumbs); shown instead of the eyebrow pill. */
  kicker?: ReactNode
  icon?: IconType
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  size?: "default" | "compact"
  className?: string
}) {
  const compact = size === "compact"
  return (
    <section
      className={cn(
        "relative isolate overflow-hidden rounded-[30px] bg-[linear-gradient(135deg,#5B3DF5_0%,#8B3DF0_55%,#E0368A_100%)] text-white shadow-[0_6px_0_#3A20B5]",
        compact ? "px-5 py-5 sm:px-7 sm:py-6" : "px-5 py-6 sm:px-8 sm:py-8",
        className,
      )}
    >
      <HeroConfetti compact={compact} />
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {kicker && <div className="mb-3">{kicker}</div>}
          {!kicker && eyebrow && (
            <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-white/20 px-3 py-1 text-[12.5px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              {eyebrow}
            </span>
          )}
          <h1
            className={cn(
              "text-balance font-display font-semibold text-white drop-shadow-[0_2px_0_rgba(58,32,181,0.35)]",
              !kicker && eyebrow ? "mt-3" : "",
              compact ? "text-[28px] leading-[1.08] sm:text-[34px]" : "text-[32px] leading-[1.04] sm:text-[44px]",
            )}
          >
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-[620px] text-pretty text-[14.5px] font-semibold leading-relaxed text-white/85 sm:text-[15.5px]">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="hero-actions flex shrink-0 flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
      </div>
      {children && <div className={compact ? "mt-5" : "mt-6 sm:mt-7"}>{children}</div>}
    </section>
  )
}

export function HeroStats({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4", className)}>{children}</div>
}

export function HeroStat({
  label,
  value,
  hint,
  tone,
}: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  tone?: "good" | "warn" | "bad"
}) {
  return (
    <div className="min-w-0 rounded-[20px] bg-white/[0.16] px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-sm sm:px-4 sm:py-3.5">
      <p className="truncate text-[12px] font-extrabold uppercase tracking-[0.06em] text-white/75">{label}</p>
      <p
        className={cn(
          "mt-1 truncate font-display text-[22px] font-semibold leading-tight tabular-nums sm:text-[26px]",
          tone === "good" ? "text-[#B8FFE4]" : tone === "warn" ? "text-[#FFE08A]" : tone === "bad" ? "text-[#FFD1DC]" : "text-white",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[12px] font-semibold text-white/70">{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Stat tiles on the light canvas                                     */
/* ------------------------------------------------------------------ */

const TONES = {
  violet: { tile: "bg-[linear-gradient(135deg,#8F74FF,#5537EE)]", ledge: "#3F25C9" },
  green: { tile: "bg-[linear-gradient(135deg,#3BD9A4,#0E9F72)]", ledge: "#0A7A57" },
  amber: { tile: "bg-[linear-gradient(135deg,#FFD84D,#F59E0B)]", ledge: "#C77C00" },
  rose: { tile: "bg-[linear-gradient(135deg,#FF7AB8,#E62F86)]", ledge: "#B01868" },
  sky: { tile: "bg-[linear-gradient(135deg,#5AD0FF,#1592D6)]", ledge: "#0E70A8" },
  ink: { tile: "bg-[linear-gradient(135deg,#4B3F8F,#1C1442)]", ledge: "#0B0726" },
} as const

export type Tone = keyof typeof TONES

export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>{children}</div>
}

export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "violet",
  className,
  highlight,
}: {
  icon?: IconType
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  tone?: Tone
  className?: string
  highlight?: boolean
}) {
  return (
    <div
      className={cn(
        "relative min-w-0 overflow-hidden rounded-[24px] p-4 sm:p-5",
        highlight
          ? "bg-[linear-gradient(135deg,#5B3DF5,#8B3DF0_55%,#E0368A)] text-white shadow-[0_5px_0_#3A20B5]"
          : "border-2 border-[#EEE9FD] bg-white shadow-[0_4px_0_#EEE9FD]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("truncate text-[12px] font-extrabold uppercase tracking-[0.06em]", highlight ? "text-white/75" : "text-[#1C1442]/50")}>{label}</span>
        {Icon && (
          <span
            className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white", highlight ? "bg-white/20" : TONES[tone].tile)}
            style={highlight ? undefined : { boxShadow: `0 3px 0 ${TONES[tone].ledge}, inset 0 1px 0 rgba(255,255,255,0.35)` }}
          >
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      <p className={cn("mt-2 truncate font-display text-[26px] font-semibold leading-tight tabular-nums sm:text-[30px]", highlight ? "text-white" : "text-[#1C1442]")}>
        {value}
      </p>
      {hint && <p className={cn("mt-1 truncate text-[12.5px] font-semibold", highlight ? "text-white/75" : "text-[#6B6589]")}>{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Panel: a white rounded section with an optional header             */
/* ------------------------------------------------------------------ */

export function Panel({
  title,
  description,
  action,
  icon: Icon,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  icon?: IconType
  children?: ReactNode
  className?: string
  bodyClassName?: string
  id?: string
}) {
  return (
    <section id={id} className={cn("min-w-0 rounded-[26px] border-2 border-[#EEE9FD] bg-white shadow-[0_4px_0_#EEE9FD]", className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#8F74FF,#5537EE)] text-white shadow-[0_3px_0_#3F25C9,inset_0_1px_0_rgba(255,255,255,0.35)]">
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="font-display text-[19px] font-semibold leading-snug text-[#1C1442]">{title}</h2>}
              {description && <p className="mt-0.5 text-[13.5px] font-semibold leading-relaxed text-[#6B6589]">{description}</p>}
            </div>
          </div>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cn("px-5 pb-5 sm:px-6 sm:pb-6", title || action ? "pt-4" : "pt-5 sm:pt-6", bodyClassName)}>{children}</div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Empty state                                                        */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: IconType
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("relative flex flex-col items-center overflow-hidden px-6 py-12 text-center", className)}>
      <span aria-hidden="true" className="fun-float absolute left-[18%] top-8 h-3.5 w-3.5 rounded-full bg-[#FFC024]/80" />
      <span aria-hidden="true" className="fun-float-slow absolute right-[20%] top-12 h-2.5 w-2.5 rounded-full bg-[#FF4D9D]/70" />
      <span aria-hidden="true" className="fun-float absolute bottom-10 left-[28%] h-2 w-2 rounded-full bg-[#23B5F2]/70 [animation-delay:-2s]" />
      {Icon && (
        <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-[linear-gradient(135deg,#8F74FF,#5537EE)] text-white shadow-[0_4px_0_#3F25C9,inset_0_2px_0_rgba(255,255,255,0.35)]">
          <Icon className="h-7 w-7" />
        </span>
      )}
      <p className="mt-5 font-display text-[19px] font-semibold text-[#1C1442]">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-[14px] font-semibold leading-relaxed text-[#6B6589]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Loading placeholders that match the real layout (no jumping)       */
/* ------------------------------------------------------------------ */

export function Shimmer({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("portal-shimmer rounded-xl", className)} />
}

export function PageSkeleton({ compact = false, tiles = 4, rows = 6 }: { compact?: boolean; tiles?: number; rows?: number }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div className={cn("rounded-[30px] bg-[linear-gradient(135deg,#5B3DF5_0%,#8B3DF0_55%,#E0368A_100%)] px-5 opacity-90 sm:px-8", compact ? "py-6" : "py-8")}>
        <div className="portal-shimmer-dark h-6 w-32 rounded-full" />
        <div className={cn("portal-shimmer-dark mt-4 rounded-xl", compact ? "h-8 w-56" : "h-10 w-72 max-w-full")} />
        <div className="portal-shimmer-dark mt-3 h-4 w-80 max-w-full rounded-full" />
      </div>
      {tiles > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: tiles }).map((_, i) => (
            <div key={i} className="rounded-[24px] border-2 border-[#EEE9FD] bg-white p-5">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="mt-4 h-7 w-24" />
            </div>
          ))}
        </div>
      )}
      <div className="rounded-[26px] border-2 border-[#EEE9FD] bg-white p-5 sm:p-6">
        <Shimmer className="h-5 w-40" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Shimmer className="h-10 w-10 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Shimmer className="h-3.5 w-1/2" />
                <Shimmer className="h-3 w-1/3" />
              </div>
              <Shimmer className="h-8 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
