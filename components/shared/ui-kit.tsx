import { Sparkline } from "./sparkline"
import type { ComponentType, ReactNode } from "react"
import { cn } from "@/lib/utils"

type IconType = ComponentType<{ className?: string }>

/* ------------------------------------------------------------------ */
/* Page header: title, description and actions, with an optional KPI */
/* row underneath (children)                                          */
/* ------------------------------------------------------------------ */

export function PageHero({
  eyebrow,
  kicker,
  icon: Icon,
  title,
  description,
  actions,
  children,
  className,
}: {
  eyebrow?: ReactNode
  /** Free-form line above the title (e.g. breadcrumbs); shown instead of the eyebrow. */
  kicker?: ReactNode
  icon?: IconType
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  size?: "default" | "compact"
  className?: string
}) {
  return (
    <section className={cn("oz-page-heading min-w-0", className)}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          {kicker && <div className="mb-2">{kicker}</div>}
          {!kicker && eyebrow && (
            <p className="mb-2 inline-flex max-w-full items-center gap-1.5 truncate text-[13px] font-medium text-oz-muted">
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              {eyebrow}
            </p>
          )}
          <h1 className="text-balance text-[26px] font-semibold leading-[1.15] tracking-[-0.025em] text-oz-ink sm:text-[30px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-[680px] text-pretty text-[14.5px] leading-relaxed text-oz-muted">{description}</p>}
        </div>
        {actions && <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </section>
  )
}

export function HeroStats({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>{children}</div>
}

const STAT_TONE = {
  good: "text-oz-good",
  warn: "text-oz-warn",
  bad: "text-oz-bad",
} as const

export function HeroStat({
  label,
  value,
  hint,
  trend,
  tone,
}: {
  trend?: number[]
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  tone?: "good" | "warn" | "bad"
}) {
  return (
    <div className="oz-summary min-w-0 rounded-2xl border border-oz-line bg-oz-surface px-4 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <p className="line-clamp-2 text-[13px] font-medium text-oz-muted">{label}</p>
      <p className={cn("mt-1.5 [overflow-wrap:anywhere] text-[22px] font-semibold leading-tight tracking-[-0.02em] tabular-nums", tone ? STAT_TONE[tone] : "text-oz-ink")}>
        {value}
      </p>
      {trend && <Sparkline values={trend} />}
      {hint && <p className="mt-0.5 line-clamp-2 text-[12.5px] text-oz-muted">{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* KPI tiles                                                          */
/* ------------------------------------------------------------------ */

const TONES = {
  violet: "bg-oz-brand-soft text-oz-brand-ink",
  green: "bg-oz-good-soft text-oz-good",
  amber: "bg-oz-warn-soft text-oz-warn",
  rose: "bg-oz-bad-soft text-oz-bad",
  sky: "bg-oz-info-soft text-oz-info",
  ink: "bg-oz-soft-2 text-oz-ink",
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
        "relative min-w-0 overflow-hidden rounded-2xl p-4",
        highlight ? "portal-glow text-white" : "border border-oz-line bg-oz-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("line-clamp-2 text-[13px] font-medium", highlight ? "text-white/70" : "text-oz-muted")}>{label}</span>
        {Icon && (
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", highlight ? "bg-white/10 text-white" : TONES[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={cn("mt-2 [overflow-wrap:anywhere] text-[24px] font-semibold leading-tight tracking-[-0.02em] tabular-nums", highlight ? "text-white" : "text-oz-ink")}>
        {value}
      </p>
      {hint && <p className={cn("mt-0.5 line-clamp-2 text-[12.5px]", highlight ? "text-white/65" : "text-oz-muted")}>{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Panel: a white card section with an optional header                */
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
    <section id={id} className={cn("oz-panel min-w-0 rounded-2xl border border-oz-line bg-oz-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)]", className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-oz-brand-soft text-oz-brand-ink">
                <Icon className="h-[18px] w-[18px]" />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-oz-ink">{title}</h2>}
              {description && <p className="mt-0.5 text-[13px] leading-relaxed text-oz-muted">{description}</p>}
            </div>
          </div>
          {action && <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cn("px-5 pb-5", title || action ? "pt-4" : "pt-5", bodyClassName)}>{children}</div>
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
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-oz-line bg-oz-surface text-oz-muted shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <p className="mt-4 text-[15px] font-semibold text-oz-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13.5px] leading-relaxed text-oz-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Loading placeholders that match the real layout                    */
/* ------------------------------------------------------------------ */

export function Shimmer({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("portal-shimmer rounded-md", className)} />
}

export function PageSkeleton({ compact = false, tiles = 4, rows = 6 }: { compact?: boolean; tiles?: number; rows?: number }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div>
        <Shimmer className="h-3.5 w-28" />
        <Shimmer className={cn("mt-3", compact ? "h-7 w-56" : "h-8 w-72 max-w-full")} />
        <Shimmer className="mt-2.5 h-4 w-96 max-w-full" />
      </div>
      {tiles > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: tiles }).map((_, i) => (
            <div key={i} className="rounded-xl border border-oz-line bg-oz-surface p-4">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="mt-3 h-6 w-24" />
            </div>
          ))}
        </div>
      )}
      <div className="rounded-2xl border border-oz-line bg-oz-surface p-5">
        <Shimmer className="h-4 w-40" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Shimmer className="h-9 w-9 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Shimmer className="h-3.5 w-1/2" />
                <Shimmer className="h-3 w-1/3" />
              </div>
              <Shimmer className="h-7 w-20 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
