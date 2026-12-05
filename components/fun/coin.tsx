import { cn } from "@/lib/utils"

/** A shiny gold coin with a star, the OfferZoro reward symbol. */
export function Coin({ className, spin = false }: { className?: string; spin?: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("h-5 w-5 shrink-0 drop-shadow-[0_2px_0_rgba(184,110,0,0.35)]", spin && "fun-spin-y", className)}
    >
      {/* Plain fills, no gradient ids: many coins share a page, and an id
          inside a hidden coin can blank every other coin in some browsers. */}
      <circle cx="16" cy="16" r="15" fill="#D98E00" />
      <circle cx="16" cy="15" r="14" fill="#FFB81F" />
      <circle cx="14.6" cy="13.2" r="11.6" fill="#FFCE3D" />
      <circle cx="13.4" cy="11.8" r="7.4" fill="#FFDD6B" opacity="0.7" />
      <circle cx="16" cy="15" r="10.5" fill="none" stroke="#FFF3C4" strokeOpacity="0.7" strokeWidth="1.5" />
      <path
        d="M16 8.6l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z"
        fill="#FFF8DC"
        stroke="#E09A00"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <ellipse cx="11" cy="9.5" rx="3.2" ry="1.6" fill="#FFFFFF" opacity="0.55" transform="rotate(-30 11 9.5)" />
    </svg>
  )
}

/** Coin + amount in a gold pill, e.g. rewards on an offer. */
export function CoinPill({ amount, className }: { amount: string | number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[#FFF3C4] py-1 pl-1 pr-3 text-[13px] font-extrabold text-[#7A4B00] shadow-[0_2px_0_#F5D98A]",
        className,
      )}
    >
      <Coin className="h-5 w-5" />
      {typeof amount === "number" ? amount.toLocaleString("en-US") : amount}
    </span>
  )
}
