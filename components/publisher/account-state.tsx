import type { ReactNode } from "react"
import { Check, Clock, ShieldAlert, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"

const STATES = {
  pending: { icon: Clock, tint: "text-[#F6C454]", glow: "rgba(245,158,11,0.32)", label: "In review" },
  rejected: { icon: XCircle, tint: "text-[#FF8080]", glow: "rgba(239,68,68,0.3)", label: "Not approved" },
  suspended: { icon: ShieldAlert, tint: "text-[#FF8080]", glow: "rgba(239,68,68,0.3)", label: "Suspended" },
} as const

const REVIEW_STEPS = ["Application sent", "Team review", "Full access"]

/** Status screen for publishers who are waiting for approval or can't use the panel right now. */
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
  const { icon: Icon, tint, label } = STATES[state]
  return (
    <div className="portal-enter relative mx-auto w-full max-w-[520px] overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0C0C12] px-6 pb-7 pt-9 sm:px-9 sm:pb-9">
      <div className="relative">
        <span className={cn("inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-2 pr-3 text-[12.5px] font-medium", tint)}>
          <Icon className="h-4 w-4" /> {label}
        </span>
        <h1 className="mt-5 text-balance font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] text-white sm:text-[32px]">{title}</h1>
        <div className="mt-3 text-pretty text-[15px] leading-relaxed text-white/60">{children}</div>

        {state === "pending" && (
          <ol className="mt-7 grid grid-cols-3 gap-2" aria-label="Application progress">
            {REVIEW_STEPS.map((step, i) => {
              const done = i === 0
              const current = i === 1
              return (
                <li key={step}>
                  <span
                    className={cn(
                      "block h-1.5 rounded-full",
                      done ? "bg-[#8B6CFF]" : current ? "bg-[#8B6CFF]/60" : "bg-white/[0.08]",
                    )}
                  />
                  <span className={cn("mt-2 flex items-center gap-1 text-[12.5px]", done || current ? "text-white/80" : "text-white/35")}>
                    {done && <Check className="h-3.5 w-3.5 text-[#A090FF]" strokeWidth={3} />}
                    {step}
                  </span>
                </li>
              )
            })}
          </ol>
        )}

        {action && <div className="mt-8 flex flex-col gap-2 sm:flex-row">{action}</div>}
      </div>
    </div>
  )
}
