import { cn } from "@/lib/utils"

/**
 * A simple, flat gold coin used as the generic reward-currency icon.
 * Plain fills only (no gradient ids), so any number can share a page.
 */
export function Coin({ className }: { className?: string; spin?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
      <circle cx="16" cy="16" r="15" fill="#E8930C" />
      <circle cx="16" cy="15.2" r="13.6" fill="#F7B12D" />
      <circle cx="16" cy="15.2" r="9.4" fill="none" stroke="#FFD677" strokeWidth="1.8" />
      <path d="M11.4 9.6a8 8 0 0 1 4.6-1.9" fill="none" stroke="#FFF1CC" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

/** Coin + amount in a soft pill, e.g. the reward on an offer. */
export function CoinPill({ amount, className }: { amount: string | number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[#FEF5E2] py-1 pl-1 pr-2.5 text-[13px] font-semibold tabular-nums text-[#8A5300]",
        className,
      )}
    >
      <Coin className="h-[18px] w-[18px]" />
      {typeof amount === "number" ? amount.toLocaleString("en-US") : amount}
    </span>
  )
}
