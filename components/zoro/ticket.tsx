import { OfferIcon } from "@/components/home/offer-icon"
import { cn } from "@/lib/utils"

/**
 * An offer drawn as a prize ticket: the offer on the left, a perforated gold
 * stub with the reward on the right. The notches are cut with a mask, so the
 * ticket works on any background.
 */
export function PrizeTicket({
  name,
  image,
  meta,
  reward,
  unit = "coins",
  tone = "light",
  className,
  eager,
}: {
  name: string
  image?: string | null
  meta?: string
  reward: number | string
  unit?: string
  tone?: "light" | "dark"
  className?: string
  eager?: boolean
}) {
  const value = typeof reward === "number" ? reward.toLocaleString("en-US") : reward
  return (
    <div
      className={cn(
        "z-ticket relative flex w-full items-stretch overflow-hidden rounded-[14px]",
        tone === "dark" ? "bg-[#10261D] text-[#F2F7F4]" : "bg-white text-[#0A1A13] shadow-[inset_0_0_0_1px_#DCE7E0]",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 pr-4">
        <OfferIcon src={image} name={name} eager={eager} className="h-11 w-11 shrink-0 rounded-[10px]" />
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold leading-tight">{name}</p>
          {meta && <p className={cn("mt-0.5 truncate text-[12.5px]", tone === "dark" ? "text-[#94A79D]" : "text-[#5D6E65]")}>{meta}</p>}
        </div>
      </div>
      <div
        className={cn(
          "z-ticket-stub flex w-[88px] shrink-0 flex-col items-center justify-center border-l-2 border-dashed px-2",
          tone === "dark" ? "border-[#06120D]/70 bg-[#F5C33B] text-[#0A1A13]" : "border-white/90 bg-[#F5C33B] text-[#0A1A13]",
        )}
      >
        <span className="font-[family-name:var(--font-zoro-display)] text-[26px] font-extrabold leading-none tabular-nums">+{value}</span>
        <span className="mt-0.5 text-[11.5px] font-semibold">{unit}</span>
      </div>
    </div>
  )
}
