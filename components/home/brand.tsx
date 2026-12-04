import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[30%] bg-gradient-to-br from-[#1FB4EE] to-[#0279B0] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
        className,
      )}
    >
      <OfferZoroLogo className="h-[58%] w-[58%]" />
    </span>
  )
}

/**
 * Logo + wordmark. "light" is for dark backgrounds, "dark" for light ones,
 * and "brand" sets the wordmark in OfferZoro blue (the site header).
 */
export function BrandLockup({ tone = "light", className }: { tone?: "light" | "dark" | "brand"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark className="h-8 w-8" />
      <span
        className={cn(
          "text-[21px] font-bold tracking-[-0.035em]",
          tone === "light" ? "text-white" : tone === "brand" ? "text-[#0288C7]" : "text-[#001F33]",
        )}
      >
        OfferZoro
      </span>
    </span>
  )
}
