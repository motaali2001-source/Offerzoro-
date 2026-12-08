"use client"

import { useEffect, useState } from "react"
import { Check } from "lucide-react"
import { OfferIcon } from "@/components/home/offer-icon"
import type { LandingOffer } from "@/lib/landing-data"
import { cn } from "@/lib/utils"

/**
 * The hero's one moving part: real offers from the live feed, each walking
 * through what happens to a conversion on OfferZoro (completed → reward
 * credited → you're paid). One row moves at a time; reduced motion shows
 * every row settled.
 */

const ACTION: Record<string, string> = {
  Gaming: "Reached level 10",
  Surveys: "Finished the survey",
  Finance: "Opened an account",
  Shopping: "Made a first purchase",
  Apps: "Installed and opened",
  Crypto: "Verified an account",
}
const STEPS = ["Completed", "Reward credited", "Paid to you"] as const

export function LedgerFeed({ offers }: { offers: LandingOffer[] }) {
  const rows = offers.slice(0, 5)
  const [active, setActive] = useState(-1)
  const [step, setStep] = useState(STEPS.length - 1)
  const [still, setStill] = useState(false)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true)
      return
    }
    let row = 0
    let s = 0
    setActive(0)
    setStep(0)
    const t = window.setInterval(() => {
      s += 1
      if (s >= STEPS.length + 1) {
        s = 0
        row = (row + 1) % rows.length
        setActive(row)
      }
      setStep(Math.min(s, STEPS.length - 1))
    }, 1100)
    return () => window.clearInterval(t)
  }, [rows.length])

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#15181E]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3.5">
        <p className="text-[13.5px] font-medium text-white">What happens on every conversion</p>
        <p className="text-[12.5px] text-white/45">Live offers</p>
      </div>
      <ul>
        {rows.map((o, i) => {
          const on = !still && i === active
          const label = on ? STEPS[step] : STEPS[2]
          const done = !on || step === STEPS.length - 1
          return (
            <li
              key={o.id}
              className={cn(
                "flex items-center gap-3.5 border-b border-white/[0.06] px-5 py-3.5 transition-colors duration-500 last:border-0",
                on && "bg-white/[0.035]",
              )}
            >
              <OfferIcon src={o.image} name={o.name} className="h-10 w-10 shrink-0 rounded-[11px] text-[14px] ring-1 ring-white/10" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-medium text-white">{o.name}</p>
                <p className="truncate text-[12.5px] text-white/45">{ACTION[o.category] ?? "Completed the offer"}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[13.5px] font-semibold tabular-nums text-white">+{o.points.toLocaleString("en-US")} coins</p>
                <p className={cn("mt-0.5 inline-flex items-center gap-1 text-[12px] transition-colors duration-500", done ? "text-[#5ED3A6]" : "text-white/50")}>
                  {done && <Check className="h-3 w-3" strokeWidth={3} />}
                  {label}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
