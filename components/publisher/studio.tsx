import Link from "next/link"
import type { ComponentType, ReactNode } from "react"
import { cn } from "@/lib/utils"

/*
 * Building blocks for the publisher panel: page frame, header, glass cards,
 * metric strips, segmented links and empty states. Everything here is
 * written for the Obsidian look: flat near-black panels with hairline
 * edges, sentence-case labels and one violet.
 */

type Icon = ComponentType<{ className?: string }>

/** Page frame: vertical rhythm and a soft entrance. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("portal-enter space-y-4 sm:space-y-5", className)}>{children}</div>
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
    <header className={cn("flex flex-col gap-4 md:flex-row md:items-center md:justify-between", className)}>
      <div className="min-w-0">
        {note && <p className="text-[13px] font-medium text-[#A3A1B5]">{note}</p>}
        <h1 className={cn("text-balance text-[24px] font-semibold [overflow-wrap:anywhere] leading-[1.15] tracking-[-0.025em] text-white sm:text-[26px]", note && "mt-1")}>
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-[640px] text-pretty text-[14px] leading-relaxed text-[#A3A1B5]">{subtitle}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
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
        "relative min-w-0 rounded-[14px] border border-white/[0.09] bg-[#0C0C12]",
        className,
      )}
    >
      {children}
    </Tag>
  )
}

/** Small muted label used as a card title. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[13px] font-medium text-[#A3A1B5]", className)}>{children}</p>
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
        {title && <p className={cn("text-[15px] font-semibold tracking-[-0.01em] text-white", label && "mt-1")}>{title}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}

/** "See all →" style link. */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[13px] font-medium text-[#B9A9FF] transition-colors hover:bg-white/[0.05] hover:text-white">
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
  good: "text-[#4BE3B0]",
  warn: "text-[#FFC857]",
  bad: "text-[#FF8A80]",
  brand: "text-[#CBC0FF]",
} as const

/** One card holding several numbers, split by hairlines (2 per row on phones). */
export function MetricStrip({ items, className }: { items: Metric[]; className?: string }) {
  return (
    <dl className={cn("oz-metrics", className)}>
      {items.map((m) => (
        <div key={m.label} data-tone={m.tone}>
          <dt>{m.label}</dt>
          <dd className={m.tone ? TONE_TEXT[m.tone] : "text-white"}>{m.value}</dd>
          {m.note && <dd>{m.note}</dd>}
        </div>
      ))}
    </dl>
  )
}

/** Links shown as a segmented switch (used for Reports: Insights / Conversions). */
export function SegmentedLinks({ items, active }: { items: { href: string; label: string }[]; active: string }) {
  return (
    <nav aria-label="Section" className="oz-tabs inline-flex max-w-full overflow-x-auto rounded-[10px] border border-white/10 bg-[#0C0C12] p-[3px]">
      {items.map((it) => {
        const on = it.href === active
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-[7px] px-3.5 py-2 text-[13.5px] font-medium transition-colors",
              on ? "bg-[#8B6CFF]/25 text-white" : "text-[#A3A1B5] hover:text-white",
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
          <span className="relative flex h-11 w-11 items-center justify-center rounded-[12px] border border-white/10 bg-white/[0.04] text-[#B9A9FF]">
            <NoteIcon className="h-5 w-5" />
          </span>
        </span>
      )}
      <p className="mt-3 text-[15px] font-semibold text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[13.5px] leading-relaxed text-[#A3A1B5]">{text}</p>}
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
        {pct > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#8B6CFF"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${c * pct} ${c}`}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[12.5px] font-semibold tabular-nums text-white">{children}</span>
    </span>
  )
}

/** Status chip for conversions and payouts. */
export function StatusChip({ status, className }: { status?: string | null; className?: string }) {
  const s = (status || "").toLowerCase()
  const look =
    s === "approved" || s === "paid" || s === "completed" || s === "sent" || s === "success"
      ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]"
      : s === "pending" || s === "processing" || s === "requested" || s === "retrying" || s === "queued"
        ? "bg-[#FFC857]/[0.12] text-[#FFC857]"
        : s === "rejected" || s === "failed" || s === "declined" || s === "chargeback"
          ? (s === "rejected" ? "bg-[#FFB37A]/[0.12] text-[#FFBB81]" : "bg-[#FF8A80]/[0.12] text-[#FF8A80]")
          : "bg-white/[0.06] text-[#A3A1B5]"
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-medium capitalize", look, className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status || "unknown"}
    </span>
  )
}
