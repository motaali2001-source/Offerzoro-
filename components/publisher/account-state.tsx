import type { ReactNode } from "react"
import { Clock, ShieldAlert, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"

const STATES = {
  pending: { icon: Clock, ring: "bg-oz-warn-soft text-oz-warn ring-oz-warn-line" },
  rejected: { icon: XCircle, ring: "bg-oz-bad-soft text-oz-bad ring-oz-bad-line" },
  suspended: { icon: ShieldAlert, ring: "bg-oz-bad-soft text-oz-bad ring-oz-bad-line" },
} as const

/** Centered card for publishers who are waiting for approval or can't use the portal right now. */
export function AccountStateCard({
  state,
  title,
  children,
  action,
}: {
  state: keyof typeof STATES
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  const { icon: Icon, ring } = STATES[state]
  return (
    <div className="portal-enter mx-auto w-full max-w-md rounded-2xl bg-oz-surface p-7 text-center ring-1 ring-oz-ink/[0.06] shadow-[0_30px_80px_-40px_rgba(28,20,66,0.35)] sm:p-9">
      <span className={cn("mx-auto flex h-16 w-16 items-center justify-center rounded-xl ring-8", ring)}>
        <Icon className="h-7 w-7" />
      </span>
      <h1 className="mt-6 text-[24px] font-semibold tracking-[-0.03em] text-oz-ink">{title}</h1>
      <div className="mt-2 text-[14.5px] leading-relaxed text-oz-muted">{children}</div>
      {action && <div className="mt-7 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}
