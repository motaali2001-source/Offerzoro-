"use client"

import { useState } from "react"
import { ArrowRight, Check, RotateCcw, Sparkles } from "lucide-react"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { OfferIcon } from "./offer-icon"
import type { LandingOffer } from "@/lib/landing-data"

const steps = ["Reach level 10", "Complete a survey", "Create an account"]
const points = (n: number) => n.toLocaleString("en-US")

function Coin({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`oz-coin ${className}`}><OfferZoroLogo /></span>
}

/** Illustrative only. This never starts tracking or connects to a user's wallet. */
export function RewardDemo({ offers }: { offers: LandingOffer[] }) {
  const [completed, setCompleted] = useState<number[]>([])
  const total = offers.reduce((sum, offer) => sum + (completed.includes(offer.id) ? offer.points : 0), 0)
  return (
    <section aria-label="Interactive offerwall example" className="oz-demo">
      <div className="oz-orbits" aria-hidden="true"><i /><i /><i /></div>
      <Coin className="oz-token-top" />
      <div className="oz-device">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-base font-bold tracking-tight">
            <OfferZoroLogo className="text-[#af9bff]" /> Rewards
          </span>
          <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-bold tabular-nums" role="status" aria-atomic="true">
            <Coin /> {points(total)} <span className="sr-only">demo coins</span>
          </span>
        </div>
        <div className="oz-feature">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-[#ffe2a7]">
            <Sparkles size={14} /> Featured game
          </span>
          <strong className="mt-6 block text-xl tracking-tight">{offers[0].name}</strong>
          <span className="text-[13px] text-white/80">Play to earn coins</span>
        </div>
        <div className="mb-2 mt-5 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Try a sample offer</h3>
          <button type="button" disabled={!completed.length} onClick={() => setCompleted([])}
            className="flex items-center gap-1.5 rounded-md p-1 text-xs text-[#c7bcff] hover:text-white disabled:text-white/50">
            <RotateCcw size={13} /> Reset
          </button>
        </div>
        <ul className="space-y-2">
          {offers.map((offer, index) => {
            const done = completed.includes(offer.id)
            return (
              <li key={offer.id}>
                <button type="button" className="oz-demo-row" disabled={done}
                  onClick={() => setCompleted((ids) => [...ids, offer.id])}>
                  <OfferIcon name={offer.name} src={offer.image} eager className="size-10 shrink-0 rounded-[11px]" />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm font-semibold">{offer.name}</strong>
                    <span className="block text-xs text-white/65">{done ? "Reward added" : steps[index]}</span>
                  </span>
                  <span className="flex items-center gap-1 font-bold tabular-nums">
                    {done ? <Check size={16} /> : <Coin />} +{points(offer.points)}
                    {!done && <ArrowRight size={14} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="mt-4 text-center text-xs text-white/60">Interactive demo · No real rewards</p>
      </div>
      <Coin className="oz-token-bottom" />
    </section>
  )
}
