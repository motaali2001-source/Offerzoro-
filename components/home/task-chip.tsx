import { CoinIcon } from "@/components/home/phone-parts"
import { cn } from "@/lib/utils"

/** A step a user completes inside an offer, with the reward it pays. */
export function TaskChip({
  n,
  label,
  points,
  className,
  delayed,
}: {
  n: number
  label: string
  points: number
  className?: string
  delayed?: boolean
}) {
  return (
    <div className={cn("pointer-events-none absolute z-20", className)}>
      <div className={cn("home-float", delayed && "home-float-delay")}>
        <div className="flex w-[226px] items-center gap-3 rounded-[16px] bg-[#14265F] py-2.5 pl-2.5 pr-2.5 text-white shadow-[0_22px_44px_-18px_rgba(20,38,95,0.75)] ring-1 ring-white/10 sm:w-[248px]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2BC7B4] to-[#1E78C8] text-[14px] font-bold">
            {n}
          </span>
          <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{label}</span>
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#5F2FC6] px-2.5 py-1 text-[12px] font-semibold">
            <CoinIcon className="h-3.5 w-3.5" />
            {points.toLocaleString("en-US")}
          </span>
        </div>
      </div>
    </div>
  )
}

