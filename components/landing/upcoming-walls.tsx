"use client"

import { motion } from "framer-motion"
import { Clock } from "lucide-react"
import { useState } from "react"

interface UpcomingWall {
  name: string
  /** short tag describing the partner */
  tag: string
  /** official logo path, served from /public */
  logo?: string
}

const UPCOMING_WALLS: UpcomingWall[] = [
  { name: "AdGate Media", tag: "Rewarded offers", logo: "/partners/adgatemedia.png" },
  { name: "BitLabs", tag: "Surveys", logo: "/partners/bitlabs.png" },
  { name: "OfferToro", tag: "CPA network", logo: "/partners/offertoro.png" },
  { name: "Revlum", tag: "Rewarded ads", logo: "/partners/revlum.png" },
  { name: "Monlix", tag: "Offerwall", logo: "/partners/monlix.svg" },
  { name: "Pollfish", tag: "Surveys", logo: "/partners/pollfish.png" },
  { name: "CPX Research", tag: "Survey wall", logo: "/partners/cpx-research.png" },
]

function WallLogo({ wall }: { wall: UpcomingWall }) {
  const [errored, setErrored] = useState(false)

  if (wall.logo && !errored) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5">
        {/* Official partner logo loaded from /public */}
        <img
          src={wall.logo || "/placeholder.svg"}
          alt={`${wall.name} logo`}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setErrored(true)}
        />
      </div>
    )
  }

  // Fallback: branded letter avatar if the logo fails to load
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-lg font-extrabold text-white">
      {wall.name.charAt(0)}
    </div>
  )
}

function WallCard({ wall }: { wall: UpcomingWall }) {
  return (
    <div className="flex w-64 shrink-0 items-center gap-4 rounded-3xl border border-brand-100 bg-white px-5 py-4 shadow-sm">
      <WallLogo wall={wall} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold text-[#0b2545]">{wall.name}</p>
        <p className="truncate text-xs text-slate-500">{wall.tag}</p>
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600">
          <Clock className="h-3 w-3" />
          Coming soon
        </span>
      </div>
    </div>
  )
}

export function UpcomingWalls() {
  // Duplicate the list so the marquee loops seamlessly.
  const track = [...UPCOMING_WALLS, ...UPCOMING_WALLS]

  return (
    <section className="overflow-hidden bg-gradient-to-b from-white to-gray-50 py-16 sm:py-20">
      <div className="mx-auto mb-10 max-w-7xl px-4 text-center sm:px-6">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-600">
          More integrations on the way
        </p>
        <h2 className="text-balance text-3xl font-bold text-[#0b2545] sm:text-4xl">
          Upcoming Offerwall Partners
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-slate-600">
          We&apos;re connecting the industry&apos;s leading offerwalls so you can maximize fill rate and revenue from a single integration.
        </p>
      </div>

      {/* Sliding marquee — moves continuously from left to right */}
      <div
        className="relative"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
        }}
      >
        <motion.div
          className="flex w-max gap-5"
          initial={{ x: "-50%" }}
          animate={{ x: "0%" }}
          transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
        >
          {track.map((wall, i) => (
            <WallCard key={`${wall.name}-${i}`} wall={wall} />
          ))}
        </motion.div>
      </div>
    </section>
  )
}
