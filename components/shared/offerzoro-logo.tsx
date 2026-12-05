import { cn } from "@/lib/utils"

/**
 * OfferZoroLogo — the OfferZoro brand mark.
 *
 * Concept: growing rewards. Three ascending bars for growth and a sparkle
 * above the tallest bar for the reward users earn. Everything uses
 * `currentColor` (white on the violet brand tile).
 */
export function OfferZoroLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-5 w-5", className)}
      aria-hidden="true"
    >
      {/* Ascending growth bars */}
      <rect x="2.6" y="14.6" width="4.8" height="6.6" rx="1.3" fill="currentColor" opacity="0.72" />
      <rect x="9.1" y="11.4" width="4.8" height="9.8" rx="1.3" fill="currentColor" opacity="0.88" />
      <rect x="15.6" y="9.6" width="4.8" height="11.6" rx="1.3" fill="currentColor" />
      {/* Reward sparkle above the tallest bar */}
      <path
        d="M18 0.6C18.26 2.96 20.04 4.74 22.4 5C20.04 5.26 18.26 7.04 18 9.4C17.74 7.04 15.96 5.26 13.6 5C15.96 4.74 17.74 2.96 18 0.6Z"
        fill="currentColor"
      />
    </svg>
  )
}
