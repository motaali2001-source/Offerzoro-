import { cn } from "@/lib/utils"

/**
 * OfferZoroLogo — a custom brand mark for OfferZoro.
 *
 * Concept: affiliate growth & boost. Three ascending bars represent compounding
 * growth, an upward arrow signals "boost", and the linked node (top-right)
 * represents the affiliate referral network spreading outward.
 *
 * Designed to render crisply on any solid background (the strokes/fills use
 * `currentColor` so it inherits the parent text color — e.g. white on the
 * cyan→teal gradient chip).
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
      <rect x="3" y="14" width="3.2" height="6" rx="1.2" fill="currentColor" opacity="0.55" />
      <rect x="8.4" y="10.5" width="3.2" height="9.5" rx="1.2" fill="currentColor" opacity="0.8" />
      <rect x="13.8" y="6.5" width="3.2" height="13.5" rx="1.2" fill="currentColor" />
      {/* Boost arrow climbing across the bars */}
      <path
        d="M4 12.5L10 9L14.5 11L21 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Referral network node at the arrow tip */}
      <path
        d="M16.5 4.2H21.3V9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
