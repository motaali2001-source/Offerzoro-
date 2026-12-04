import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[30%] bg-gradient-to-br from-[#8B7CFF] to-[#5B4BF0] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
        className,
      )}
    >
      <OfferZoroLogo className="h-[58%] w-[58%]" />
    </span>
  )
}

export function BrandLockup({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark className="h-8 w-8" />
      <span
        className={cn(
          "text-[20px] font-semibold tracking-[-0.03em]",
          tone === "light" ? "text-white" : "text-[#0B0A1F]",
        )}
      >
        OfferZoro
      </span>
    </span>
  )
}
