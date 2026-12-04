"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion"
import { OfferRow, OfferTile, PopularHeader } from "@/components/home/phone-parts"
import type { LandingOffer } from "@/lib/landing-data"

const CYCLE_MS = 3200

/**
 * The phone's offer list. With enough live offers it rotates one step every
 * few seconds: the first tile leaves, the rest slide up and a new offer joins.
 */
export function PhoneFeed({ offers }: { offers: LandingOffer[] }) {
  const reduced = useReducedMotion()
  const [start, setStart] = useState(0)
  const canCycle = offers.length > 6 && !reduced

  useEffect(() => {
    if (!canCycle) return
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setStart((s) => (s + 1) % offers.length)
    }, CYCLE_MS)
    return () => window.clearInterval(id)
  }, [canCycle, offers.length])

  const at = (i: number) => offers[(start + i) % offers.length]
  const featured = [at(0), at(1)]
  const more = [at(2), at(3), at(4), at(5)]
  const spring = { type: "spring" as const, stiffness: 260, damping: 30 }

  return (
    <LayoutGroup>
      <div className="mt-4 rounded-[24px] bg-white/[0.04] p-2.5 ring-1 ring-white/[0.07]">
        <PopularHeader />
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {featured.map((offer) => (
              <motion.div
                key={`f-${offer.id}`}
                layout
                initial={{ opacity: 0, scale: 0.92, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -10 }}
                transition={spring}
                className="min-w-0"
              >
                <OfferTile offer={offer} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {more.map((offer) => (
            <motion.div
              key={`r-${offer.id}`}
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={spring}
            >
              <OfferRow offer={offer} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  )
}
