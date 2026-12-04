import type { ComponentType, ReactNode } from "react"
import { cn } from "@/lib/utils"

type IconType = ComponentType<{ className?: string }>

/* ------------------------------------------------------------------ */
/* Page hero: the dark, glowing header every portal and admin page uses */
/* ------------------------------------------------------------------ */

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
        "portal-glow relative isolate overflow-hidden rounded-[28px] bg-[#0B0A1F] text-white shadow-[0_30px_60px_-40px_rgba(11,10,31,0.8)]",
        compact ? "px-5 py-5 sm:px-7 sm:py-6" : "px-5 py-6 sm:px-8 sm:py-8",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(70%_90%_at_85%_0%,black,transparent)]"
      />
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {kicker && <div className="mb-3">{kicker}</div>}
          {!kicker && eyebrow && (
            <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-white/[0.07] px-3 py-1 text-[12px] font-semibold text-white/70 ring-1 ring-inset ring-white/10">
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#B9AEFF]" />}
              {eyebrow}
            </span>
          )}
          <h1
            className={cn(
              "text-balance font-semibold text-white",
              !kicker && eyebrow ? "mt-3" : "",
              compact
                ? "text-[26px] leading-[1.1] tracking-[-0.035em] sm:text-[32px]"
                : "text-[30px] leading-[1.05] tracking-[-0.04em] sm:text-[42px]",
            )}
          >
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-[620px] text-pretty text-[14.5px] leading-relaxed text-white/60 sm:text-[15.5px]">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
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
    <div className="min-w-0 rounded-2xl bg-white/[0.06] px-3.5 py-3 ring-1 ring-inset ring-white/10 sm:px-4 sm:py-3.5">
      <p className="truncate text-[12px] font-medium text-white/50">{label}</p>
      <p
        className={cn(
          "mt-1 truncate text-[20px] font-semibold leading-tight tracking-[-0.03em] tabular-nums sm:text-[24px]",
          tone === "good" ? "text-emerald-300" : tone === "warn" ? "text-amber-300" : tone === "bad" ? "text-rose-300" : "text-white",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[12px] text-white/45">{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Stat tiles on the light canvas                                     */
/* ------------------------------------------------------------------ */

const TONES = {
  violet: "bg-[#EAE6FF] text-[#5B4BF0]",
  green: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
  sky: "bg-sky-50 text-sky-600",
  ink: "bg-[#0B0A1F]/[0.06] text-[#0B0A1F]/70",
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
        "min-w-0 rounded-[22px] p-4 sm:p-5",
        highlight
          ? "portal-glow bg-[#0B0A1F] text-white shadow-[0_24px_50px_-32px_rgba(11,10,31,0.9)]"
          : "bg-white ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_1px_2px_rgba(11,10,31,0.04),0_14px_34px_-30px_rgba(11,10,31,0.35)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("truncate text-[12.5px] font-medium", highlight ? "text-white/55" : "text-[#6B6A80]")}>{label}</span>
        {Icon && (
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
              highlight ? "bg-white/10 text-[#C9C2FF]" : TONES[tone],
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p
        className={cn(
          "mt-2 truncate text-[24px] font-semibold leading-tight tracking-[-0.035em] tabular-nums sm:text-[28px]",
          highlight ? "text-white" : "text-[#0B0A1F]",
        )}
      >
        {value}
      </p>
      {hint && <p className={cn("mt-1 truncate text-[12.5px]", highlight ? "text-white/50" : "text-[#6B6A80]")}>{hint}</p>}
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
    <section
      id={id}
      className={cn(
        "min-w-0 rounded-[24px] bg-white ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_1px_2px_rgba(11,10,31,0.04),0_18px_40px_-34px_rgba(11,10,31,0.35)]",
        className,
      )}
    >
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAE6FF] text-[#5B4BF0]">
                <Icon className="h-[18px] w-[18px]" />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-[17px] font-semibold leading-snug tracking-[-0.02em] text-[#0B0A1F]">{title}</h2>}
              {description && <p className="mt-0.5 text-[13.5px] leading-relaxed text-[#6B6A80]">{description}</p>}
            </div>
          </div>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cn("px-5 pb-5 sm:px-6 sm:pb-6", title || action ? "pt-4" : "pt-5 sm:pt-6", bodyClassName)}>
        {children}
      </div>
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
        <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-[#EAE6FF] text-[#5B4BF0] ring-8 ring-[#F4F2FF]">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <p className="mt-5 text-[16px] font-semibold tracking-[-0.02em] text-[#0B0A1F]">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-[#6B6A80]">{description}</p>}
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
      <div className={cn("portal-glow rounded-[28px] bg-[#0B0A1F] px-5 sm:px-8", compact ? "py-6" : "py-8")}>
        <div className="portal-shimmer-dark h-6 w-32 rounded-full" />
        <div className={cn("portal-shimmer-dark mt-4 rounded-xl", compact ? "h-8 w-56" : "h-10 w-72 max-w-full")} />
        <div className="portal-shimmer-dark mt-3 h-4 w-80 max-w-full rounded-full" />
      </div>
      {tiles > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: tiles }).map((_, i) => (
            <div key={i} className="rounded-[22px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06]">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="mt-4 h-7 w-24" />
            </div>
          ))}
        </div>
      )}
      <div className="rounded-[24px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06] sm:p-6">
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
