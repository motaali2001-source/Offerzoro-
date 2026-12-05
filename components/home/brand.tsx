import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[32%] bg-[linear-gradient(135deg,#7C5CFF,#C43DFF_55%,#FF4D9D)] text-white shadow-[0_3px_0_#A12A86,inset_0_1px_0_rgba(255,255,255,0.4)]",
        className,
      )}
    >
      <OfferZoroLogo className="h-[58%] w-[58%]" />
    </span>
  )
}

/**
 * Logo + wordmark. "light" is for dark backgrounds, "dark" for light ones,
 * and "brand" sets the wordmark in OfferZoro violet (the site header).
 * "Zoro" always gets the playful accent: gold on dark backgrounds, the
 * violet-to-pink gradient on light ones.
 */
export function BrandLockup({ tone = "light", className }: { tone?: "light" | "dark" | "brand"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark className="h-8 w-8" />
      <span
        className={cn(
          "font-display text-[23px] font-semibold tracking-[-0.01em]",
          tone === "light" ? "text-white" : tone === "brand" ? "text-[#5537EE]" : "text-[#1C1442]",
        )}
      >
        Offer<span className={tone === "light" ? "gold-text" : "fun-text"}>Zoro</span>
      </span>
    </span>
  )
}
