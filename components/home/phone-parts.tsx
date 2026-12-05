import { ChevronRight, Sparkles } from "lucide-react"
import { OfferIcon } from "@/components/home/offer-icon"
import type { LandingOffer } from "@/lib/landing-data"
import { Coin } from "@/components/fun/coin"
import { cn } from "@/lib/utils"

// Shared pieces of the landing-page phone. No "use client": these render on
// the server for the static page and inside the animated feed on the client.

export function formatPoints(points: number) {
  return points > 0 ? `+${points.toLocaleString("en-US")}` : "Earn"
}

/** The gold OfferZoro coin (see components/fun/coin.tsx). */
export function CoinIcon({ className }: { className?: string }) {
  return <Coin className={cn("h-4 w-4", className)} />
}

export function OfferTile({ offer }: { offer: LandingOffer }) {
  return (
    <div className="min-w-0 rounded-[18px] border-2 border-[#EEE9FD] bg-white p-1.5 shadow-[0_3px_0_#E4DCFF]">
      <div className="relative aspect-[1/0.86] overflow-hidden rounded-[13px] bg-[#EFEAFE]">
        {/* Soft halo of the artwork behind the icon */}
        <OfferIcon
          src={offer.image}
          name={offer.name}
          className="absolute inset-0 h-full w-full scale-125 opacity-40 blur-xl"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <OfferIcon
            src={offer.image}
            name={offer.name}
            className="h-[60%] w-[60%] rounded-[22%] text-[22px] shadow-[0_8px_18px_-8px_rgba(28,20,66,0.55)]"
          />
        </div>
        <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-1.5 py-[3px] text-[8.5px] font-extrabold uppercase tracking-wide text-[#5537EE]">
          {offer.type}
        </span>
      </div>
      <p className="mt-1.5 truncate px-0.5 text-[12px] font-extrabold text-[#1C1442]">{offer.name}</p>
      <p className="truncate px-0.5 text-[10px] font-semibold text-[#6B6589]">{offer.category}</p>
      <div className="mt-1.5 flex items-center justify-center gap-1 rounded-full bg-[#FFC024] py-1 text-[11.5px] font-extrabold text-[#4A2E00] shadow-[0_2px_0_#D98E00]">
        <CoinIcon className="h-3.5 w-3.5" />
        {formatPoints(offer.points)}
      </div>
    </div>
  )
}

export function OfferRow({ offer }: { offer: LandingOffer }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border-2 border-[#EEE9FD] bg-white p-1.5 pr-2 shadow-[0_3px_0_#E4DCFF]">
      <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 shrink-0 rounded-xl text-[15px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-extrabold text-[#1C1442]">{offer.name}</p>
        <p className="truncate text-[10px] font-semibold text-[#6B6589]">
          {offer.category} · {offer.type}
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#FFC024] px-2 py-1 text-[11px] font-extrabold text-[#4A2E00] shadow-[0_2px_0_#D98E00]">
        <CoinIcon className="h-3 w-3" />
        {formatPoints(offer.points)}
      </span>
    </div>
  )
}

export function PopularHeader() {
  return (
    <div className="flex items-center justify-between px-1">
      <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#1C1442]">
        <Sparkles className="h-3.5 w-3.5 text-[#FF4D9D]" />
        Popular now
      </p>
      <span className="flex items-center text-[10.5px] font-extrabold text-[#6A4CFF]">
        View all
        <ChevronRight className="h-3 w-3" />
      </span>
    </div>
  )
}
