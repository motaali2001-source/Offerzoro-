import { ChevronRight, Sparkles } from "lucide-react"
import { OfferIcon } from "@/components/home/offer-icon"
import type { LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

// Shared pieces of the landing-page phone. No "use client": these render on
// the server for the static page and inside the animated feed on the client.

export function formatPoints(points: number) {
  return points > 0 ? `+${points.toLocaleString("en-US")}` : "Earn"
}

export function CoinIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FCD34D] to-[#F59E0B] text-[8px] font-black text-[#7C2D12] shadow-[inset_0_-1px_0_rgba(0,0,0,0.15)]",
        className,
      )}
    >
      C
    </span>
  )
}

export function OfferTile({ offer }: { offer: LandingOffer }) {
  return (
    <div className="min-w-0 rounded-[18px] bg-white/[0.06] p-2 ring-1 ring-white/[0.06]">
      <div className="relative aspect-[1/0.92] overflow-hidden rounded-[14px] bg-[#0D2B40]">
        {/* Soft halo of the artwork behind the icon */}
        <OfferIcon
          src={offer.image}
          name={offer.name}
          className="absolute inset-0 h-full w-full scale-125 opacity-60 blur-xl"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <OfferIcon
            src={offer.image}
            name={offer.name}
            className="h-[62%] w-[62%] rounded-[22%] text-[22px] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.7)]"
          />
        </div>
        <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-[3px] text-[8.5px] font-semibold uppercase tracking-wide text-white/90 backdrop-blur">
          {offer.type}
        </span>
      </div>
      <p className="mt-2 truncate px-0.5 text-[10px] text-white/45">{offer.category}</p>
      <p className="truncate px-0.5 text-[12px] font-semibold text-white">{offer.name}</p>
      <div className="mt-2 flex items-center gap-1 border-t border-white/[0.07] px-0.5 pt-2">
        <CoinIcon className="h-3.5 w-3.5" />
        <span className="text-[12px] font-semibold text-white">{formatPoints(offer.points)}</span>
        <span className="text-[10px] text-white/40">Coins</span>
      </div>
    </div>
  )
}

export function OfferRow({ offer }: { offer: LandingOffer }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.04] p-2 ring-1 ring-white/[0.05]">
      <OfferIcon src={offer.image} name={offer.name} className="h-10 w-10 shrink-0 rounded-xl text-[15px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold text-white">{offer.name}</p>
        <p className="truncate text-[10px] text-white/45">
          {offer.category} · {offer.type}
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#0279B0] px-2.5 py-1 text-[11px] font-semibold text-white">
        <CoinIcon className="h-3 w-3" />
        {formatPoints(offer.points)}
      </span>
    </div>
  )
}

export function PopularHeader() {
  return (
    <div className="flex items-center justify-between px-1">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
        <Sparkles className="h-3.5 w-3.5 text-[#6FCDF2]" />
        Popular now
      </p>
      <span className="flex items-center rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-white/60">
        View all
        <ChevronRight className="h-3 w-3" />
      </span>
    </div>
  )
}
