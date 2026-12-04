import { PhoneFeed } from "@/components/home/phone-feed"
import { CoinIcon } from "@/components/home/phone-parts"
import type { LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

export { CoinIcon, formatPoints } from "@/components/home/phone-parts"

/**
 * Generic, unbranded offers used only when no live offers can be loaded.
 */
export const SAMPLE_OFFERS: LandingOffer[] = [
  { id: -1, name: "Puzzle Quest", image: "", category: "Gaming", type: "CPE", points: 2400 },
  { id: -2, name: "Daily Survey", image: "", category: "Surveys", type: "CPA", points: 150 },
  { id: -3, name: "Budget Buddy", image: "", category: "Finance", type: "CPA", points: 900 },
  { id: -4, name: "Shop & Save", image: "", category: "Shopping", type: "CPS", points: 600 },
  { id: -5, name: "Word Battle", image: "", category: "Gaming", type: "CPI", points: 320 },
  { id: -6, name: "Fit Tracker", image: "", category: "Apps", type: "CPI", points: 450 },
]

function StatusBar() {
  return (
    <div className="flex items-center justify-between px-7 pt-[15px] text-[12px] font-semibold text-white">
      <span>9:41</span>
      <span className="flex items-center gap-1.5" aria-hidden="true">
        <span className="flex items-end gap-[2px]">
          <span className="h-[4px] w-[3px] rounded-[1px] bg-white" />
          <span className="h-[6px] w-[3px] rounded-[1px] bg-white" />
          <span className="h-[8px] w-[3px] rounded-[1px] bg-white" />
          <span className="h-[10px] w-[3px] rounded-[1px] bg-white" />
        </span>
        <span className="relative h-[11px] w-[22px] rounded-[3px] border border-white/70 p-[1.5px]">
          <span className="block h-full w-[72%] rounded-[1.5px] bg-white" />
        </span>
      </span>
    </div>
  )
}

/**
 * A phone showing what an OfferZoro offerwall looks like inside a publisher's app.
 * The offers are live when available; the balance and coin name are examples
 * of what a publisher configures.
 */
export function PhoneMockup({ offers, className }: { offers: LandingOffer[]; className?: string }) {
  const list = offers.length >= 4 ? offers : SAMPLE_OFFERS

  return (
    <div className={cn("relative w-[292px] sm:w-[318px]", className)}>
      <div className="rounded-[54px] bg-gradient-to-b from-[#2A2747] to-[#16142B] p-[9px] shadow-[0_50px_120px_-30px_rgba(108,92,255,0.75),inset_0_1px_0_rgba(255,255,255,0.18)] ring-1 ring-white/15">
        <div className="relative overflow-hidden rounded-[46px] bg-[#0E0D22]">
          <div className="absolute left-1/2 top-[11px] z-10 h-[27px] w-[94px] -translate-x-1/2 rounded-full bg-black" />
          <StatusBar />

          <div className="px-3.5 pb-8 pt-7">
            <div className="flex items-start justify-between gap-2 px-1">
              <div>
                <p className="text-[19px] font-semibold leading-[1.15] tracking-[-0.02em] text-white">Complete offers</p>
                <p className="text-[19px] font-semibold leading-[1.15] tracking-[-0.02em] text-white/40">to earn Coins</p>
              </div>
              <span className="mt-1 flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white ring-1 ring-white/10">
                <CoinIcon className="h-4 w-4" />
                2,450
              </span>
            </div>

            <div className="mt-4 flex gap-1.5 px-1 text-[11px] font-semibold">
              <span className="rounded-full bg-white px-3 py-1.5 text-[#0B0A1F]">All</span>
              <span className="rounded-full bg-white/[0.06] px-3 py-1.5 text-white/60">Games</span>
              <span className="rounded-full bg-white/[0.06] px-3 py-1.5 text-white/60">Apps</span>
              <span className="rounded-full bg-white/[0.06] px-3 py-1.5 text-white/60">Surveys</span>
            </div>

            <PhoneFeed offers={list} />
          </div>
        </div>
      </div>
    </div>
  )
}
