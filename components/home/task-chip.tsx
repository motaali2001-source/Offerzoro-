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
        <div className="flex w-[226px] items-center gap-2.5 rounded-[18px] border-2 border-white bg-white py-2 pl-2 pr-2 text-[#1C1442] shadow-[0_5px_0_rgba(58,32,181,0.28),0_24px_40px_-20px_rgba(28,20,66,0.6)] sm:w-[248px]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#8F74FF,#5537EE)] font-display text-[16px] font-semibold text-white shadow-[0_3px_0_#3F25C9]">
            {n}
          </span>
          <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold">{label}</span>
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#FFC024] px-2.5 py-1 text-[12.5px] font-extrabold text-[#4A2E00] shadow-[0_2px_0_#D98E00]">
            <CoinIcon className="h-4 w-4" />
            +{points.toLocaleString("en-US")}
          </span>
        </div>
      </div>
    </div>
  )
}

