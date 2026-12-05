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
    <div className="flex items-center justify-between px-5 pt-[13px] text-[12px] font-bold text-white">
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

const CHIPS = [
  { label: "All", className: "bg-[#6A4CFF] text-white shadow-[0_2px_0_#4527D6]" },
  { label: "Games", className: "bg-[#FFE6F2] text-[#C21C6E]" },
  { label: "Apps", className: "bg-[#E0F5FF] text-[#0B6FA8]" },
  { label: "Surveys", className: "bg-[#DCFBEF] text-[#067A55]" },
]

/**
 * A phone showing what an OfferZoro offerwall looks like inside a publisher's app.
 * The offers are live when available; the balance and coin name are examples
 * of what a publisher configures.
 */
export function PhoneMockup({ offers, className }: { offers: LandingOffer[]; className?: string }) {
  const list = offers.length >= 4 ? offers : SAMPLE_OFFERS

  return (
    <div className={cn("relative w-[292px] sm:w-[318px]", className)}>
      <div className="rounded-[54px] bg-[linear-gradient(180deg,#2E2370,#1C1442)] p-[9px] shadow-[0_40px_90px_-30px_rgba(28,20,66,0.85),inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-white/20">
        <div className="relative overflow-hidden rounded-[46px] bg-[#F7F4FF]">
          <div className="absolute left-1/2 top-[11px] z-10 h-[27px] w-[94px] -translate-x-1/2 rounded-full bg-black" />

          <div className="relative overflow-hidden rounded-b-[28px] bg-[linear-gradient(135deg,#6A4CFF_0%,#A24DF5_55%,#FF5CA8_100%)] pb-4">
            <span aria-hidden="true" className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
            <StatusBar />
            <div className="relative mt-6 flex items-end justify-between gap-2 px-5">
              <div>
                <p className="text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-white/75">Your balance</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-display text-[26px] font-semibold leading-none text-white">
                  <CoinIcon className="h-6 w-6" />
                  2,450
                </p>
              </div>
              <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-extrabold text-white">Coins</span>
            </div>
            <p className="relative mt-3 px-5 font-display text-[17px] font-semibold leading-tight text-white">Complete offers to earn Coins</p>
          </div>

          <div className="px-3 pb-7 pt-3">
            <div className="flex gap-1.5 px-0.5 text-[11px] font-extrabold">
              {CHIPS.map((chip) => (
                <span key={chip.label} className={cn("rounded-full px-2.5 py-1.5", chip.className)}>
                  {chip.label}
                </span>
              ))}
            </div>

            <PhoneFeed offers={list} />
          </div>
        </div>
      </div>
    </div>
  )
}
