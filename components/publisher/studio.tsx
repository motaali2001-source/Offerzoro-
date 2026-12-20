import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CountUp } from "@/components/publisher/motion"

/*
 * Building blocks for the publisher panel: page frame, header, glass cards,
 * metric strips, segmented links and empty states. Everything here is
 * written for the Midnight look the panel always uses.
 */

type Icon = ComponentType<{ className?: string }>

/** Page frame: vertical rhythm, and the page's sections arrive one after another. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("pz-enter space-y-6 sm:space-y-8", className)}>{children}</div>
}

/** Page title in the wide display face, with an optional note line and actions. */
export function ScreenHeader({
  note,
  title,
  subtitle,
  actions,
  className,
}: {
  note?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)}>
      <div className="min-w-0">
        {note && <p className="text-[14.5px] font-medium text-oz-muted">{note}</p>}
        <h1 className={cn("text-balance font-display text-[50px] leading-[0.95] tracking-[-0.01em] text-oz-ink sm:text-[68px]", note && "mt-1.5")}>
          {title}
        </h1>
        {subtitle && <p className="mt-3 max-w-[640px] text-pretty text-[16px] leading-[1.6] text-oz-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/** Glass card. */
export function Surface({
  children,
  className,
  as: Tag = "section",
  id,
}: {
  children: ReactNode
  className?: string
  as?: "section" | "div" | "article" | "li"
  id?: string
}) {
  return (
    <Tag
      id={id}
      className={cn(
        "pz-card relative min-w-0 rounded-[24px]",
        className,
      )}
    >
      {children}
    </Tag>
  )
}

/** Small label used as a card title. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[14.5px] font-medium text-oz-muted", className)}>{children}</p>
}

/** Card header: a label (and optional line under it) with an action on the right. */
export function SurfaceHead({
  label,
  title,
  action,
  className,
}: {
  label?: ReactNode
  title?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        {label && <Label>{label}</Label>}
        {title && <p className={cn("text-[17px] font-semibold tracking-[-0.015em] text-oz-ink", label && "mt-1.5")}>{title}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}

/** "See all →" style link. */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] font-medium text-pz-soft transition-colors hover:bg-oz-ink/[0.05] hover:text-oz-ink">
      {children}
      <span aria-hidden="true">→</span>
    </Link>
  )
}

export type Metric = {
  label: string
  value: ReactNode
  note?: ReactNode
  tone?: "good" | "warn" | "bad" | "brand"
}

const TONE_TEXT = {
  good: "text-oz-good",
  warn: "text-oz-warn",
  bad: "text-oz-bad",
  brand: "text-pz-soft",
} as const

/** One card holding several numbers, split by hairlines (2 per row on phones). */
export function MetricStrip({ items, className }: { items: Metric[]; className?: string }) {
  const cols = items.length >= 4 ? "lg:grid-cols-4" : items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"
  return (
    <Surface className={cn("overflow-hidden", className)}>
      <dl className={cn("grid grid-cols-2", cols)}>
        {items.map((m, i) => (
          <div
            key={m.label}
            className={cn(
              "min-w-0 px-4 py-4 sm:px-6 sm:py-6",
              i % 2 === 1 && "border-l border-oz-ink/[0.06]",
              i >= 2 && "border-t border-oz-ink/[0.06] lg:border-t-0",
              i > 0 && "lg:border-l lg:border-oz-ink/[0.06]",
            )}
          >
            <dt className="truncate text-[14px] font-medium text-oz-muted">{m.label}</dt>
            <dd className={cn("num mt-2 truncate text-[27px] font-semibold leading-none sm:text-[32px]", m.tone ? TONE_TEXT[m.tone] : "text-oz-ink")}>
              <CountUp>{m.value}</CountUp>
            </dd>
            {m.note && <dd className="mt-1.5 truncate text-[13.5px] text-oz-faint">{m.note}</dd>}
          </div>
        ))}
      </dl>
    </Surface>
  )
}

/** Links shown as a segmented switch (used for Reports: Insights / Conversions). */
export function SegmentedLinks({ items, active }: { items: { href: string; label: string }[]; active: string }) {
  return (
    <nav aria-label="Section" className="inline-flex rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-1">
      {items.map((it) => {
        const on = it.href === active
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "pz-press rounded-full px-4 py-2 text-[14.5px] font-medium",
              on ? "bg-oz-ink text-oz-on-ink shadow-[0_8px_20px_-10px_rgb(var(--pz-tint)/0.55)]" : "text-oz-muted hover:bg-oz-ink/[0.05] hover:text-oz-ink",
            )}
          >
            {it.label}
          </Link>
        )
      })}
    </nav>
  )
}

/** Quiet empty state for cards. */
export function EmptyNote({
  icon: NoteIcon,
  title,
  text,
  action,
  className,
}: {
  icon?: Icon
  title: ReactNode
  text?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      {NoteIcon && (
        <span className="relative flex h-14 w-14 items-center justify-center">
          <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,rgba(217,194,154,0.35),transparent)]" />
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-oz-ink/10 bg-oz-ink/[0.05] text-pz-soft">
            <NoteIcon className="h-5 w-5" />
          </span>
        </span>
      )}
      <p className="mt-3 text-[16px] font-semibold text-oz-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[14.5px] leading-relaxed text-oz-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Round progress ring with the value in the middle. */
export function Ring({ value, max, size = 56, children }: { value: number; max: number; size?: number; children?: ReactNode }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="5" className="text-oz-ink/10" />
        {pct > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            className="pz-arc text-pz"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${c * pct} ${c}`}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13.5px] font-semibold tabular-nums text-oz-ink">{children}</span>
    </span>
  )
}

/** Status chip for conversions and payouts. */
export function StatusChip({ status, className }: { status?: string | null; className?: string }) {
  const s = (status || "").toLowerCase()
  const look =
    s === "approved" || s === "paid" || s === "completed" || s === "sent" || s === "success"
      ? "bg-oz-good/[0.14] text-oz-good"
      : s === "pending" || s === "processing" || s === "requested" || s === "retrying" || s === "queued"
        ? "bg-oz-warn/[0.14] text-oz-warn"
        : s === "rejected" || s === "failed" || s === "declined" || s === "chargeback"
          ? "bg-oz-bad/[0.14] text-oz-bad"
          : "bg-oz-ink/[0.06] text-oz-muted"
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12.5px] font-medium capitalize", look, className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status || "unknown"}
    </span>
  )
}
