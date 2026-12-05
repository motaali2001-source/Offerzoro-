import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { cn } from "@/lib/utils"

/** The OfferZoro symbol in white on a violet tile (for app-icon style spots). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-[28%] bg-[#5B3DF5] text-white", className)}>
      <OfferZoroLogo className="h-[58%] w-[58%]" />
    </span>
  )
}

/**
 * The OfferZoro logo: the violet symbol next to the lowercase "offerzoro"
 * wordmark. "light" is for dark backgrounds, "dark" and "brand" for light ones.
 */
export function BrandLockup({ tone = "light", className }: { tone?: "light" | "dark" | "brand"; className?: string }) {
  const onDark = tone === "light"
  return (
    <span className={cn("inline-flex items-center gap-[7px]", className)} aria-label="OfferZoro">
      <OfferZoroLogo className={cn("h-[26px] w-[29px]", onDark ? "text-[#9D8BFF]" : "text-[#5B3DF5]")} />
      <span
        aria-hidden="true"
        className={cn("font-sans text-[23px] font-bold leading-none tracking-[-0.05em]", onDark ? "text-white" : "text-[#0F1222]")}
      >
        offerzoro
      </span>
    </span>
  )
}
