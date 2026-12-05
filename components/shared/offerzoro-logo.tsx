import { cn } from "@/lib/utils"

/** The symbol's view box: three slanted growth bars and the reward sparkle. */
export const LOGO_VIEWBOX = "-1.564 -0.6 34.964 30.7"
export const LOGO_BARS = "M0.639 21.5C1.121 19.567 3.079 18 5.012 18C6.945 18 8.121 19.567 7.639 21.5L6.517 26C6.036 27.933 4.078 29.5 2.145 29.5C0.212 29.5 -0.964 27.933 -0.483 26ZM11.011 16C11.493 14.067 13.45 12.5 15.383 12.5C17.316 12.5 18.493 14.067 18.011 16L15.517 26C15.036 27.933 13.078 29.5 11.145 29.5C9.212 29.5 8.036 27.933 8.517 26ZM21.257 11C21.739 9.067 23.697 7.5 25.63 7.5C27.563 7.5 28.739 9.067 28.257 11L24.517 26C24.036 27.933 22.078 29.5 20.145 29.5C18.212 29.5 17.036 27.933 17.517 26Z"
export const LOGO_SPARKLE = "M29.2 0 29.942 2.858 32.8 3.6 29.942 4.342 29.2 7.2 28.458 4.342 25.6 3.6 28.458 2.858Z"

/**
 * OfferZoroLogo — the OfferZoro symbol.
 *
 * Three ascending bars, leaning forward, for growth, and a sparkle above the
 * tallest one for the reward users earn. Drawn in `currentColor`.
 */
export function OfferZoroLogo({ className }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} fill="currentColor" xmlns="http://www.w3.org/2000/svg" className={cn("h-5 w-5", className)} aria-hidden="true">
      <path d={LOGO_BARS} />
      <path d={LOGO_SPARKLE} />
    </svg>
  )
}
