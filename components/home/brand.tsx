import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { cn } from "@/lib/utils"

/** The OfferZoro mark: white growth bars and sparkle on a violet tile. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[28%] bg-[#5B3DF5] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]",
        className,
      )}
    >
      <OfferZoroLogo className="h-[60%] w-[60%]" />
    </span>
  )
}

/**
 * Logo + wordmark. "light" is for dark backgrounds, "dark" and "brand" for
 * light ones.
 */
export function BrandLockup({ tone = "light", className }: { tone?: "light" | "dark" | "brand"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BrandMark className="h-7 w-7" />
      <span className={cn("text-[19px] font-semibold tracking-[-0.03em]", tone === "light" ? "text-white" : "text-[#0F1222]")}>
        OfferZoro
      </span>
    </span>
  )
}
