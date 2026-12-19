import Link from "next/link"
import { Sparkle } from "lucide-react"
import { cn } from "@/lib/utils"

/** The wine ribbon above the site header while the Christmas season runs. */
export function FestiveRibbon({ className }: { className?: string }) {
  return (
    <div className={cn("relative z-[51] border-b border-[#D9C29A]/25 bg-[#4A0A16] text-[#F3E6C8]", className)}>
      <p className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-5 py-2.5 text-center text-[13.5px] leading-snug sm:px-8">
        <span>
          <Sparkle aria-hidden className="mr-2 inline h-3.5 w-3.5 -translate-y-px text-[#D9C29A]" />
          The Christmas boost is here: let your users earn up to 2× coins on every offer, until 6 January.
        </span>
        <Link href="/publisher#christmas-boost" className="font-semibold text-white underline decoration-[#D9C29A]/70 underline-offset-[3px] hover:decoration-white">
          Switch it on
        </Link>
      </p>
    </div>
  )
}

/** Fine champagne sparkle over a dark area. Positions are fixed so server and browser agree. */
export function Snowfall({ count = 28, height = 620, className }: { count?: number; height?: number; className?: string }) {
  const flakes = Array.from({ length: count }, (_, i) => {
    const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280
    return {
      left: `${(r(1) * 100).toFixed(2)}%`,
      size: 2 + Math.round(r(2) * 2),
      duration: 10 + r(3) * 10,
      delay: -r(4) * 20,
      opacity: 0.3 + r(5) * 0.5,
    }
  })
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} style={{ ["--z-fall" as string]: `${height}px` }}>
      {flakes.map((f, i) => (
        <span
          key={i}
          className="z-flake"
          style={{ left: f.left, width: f.size, height: f.size, opacity: f.opacity, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s` }}
        />
      ))}
    </div>
  )
}

const BAUBLES = ["#D9C29A", "#8E1A2E", "#F3E6C8"]

/**
 * A champagne garland: a fine rope in `swags` loops with glossy baubles in
 * champagne, wine and ivory. Drawn for a `width` x `height` box and scaled to fit.
 */
export function Garland({ width = 1440, height = 150, swags = 3, sag = 44, per = 5, className, id = "gl" }: {
  width?: number
  height?: number
  swags?: number
  sag?: number
  per?: number
  className?: string
  id?: string
}) {
  const y0 = 14
  const parts: React.ReactNode[] = []
  let k = 0
  for (let i = 0; i < swags; i++) {
    const x0 = (width * i) / swags
    const x1 = (width * (i + 1)) / swags
    const cx = (x0 + x1) / 2
    const cy = y0 + 2 * sag
    const d = `M${x0.toFixed(1)},${y0} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x1.toFixed(1)},${y0}`
    parts.push(<path key={`r${i}`} d={d} stroke="#3A2E1A" strokeWidth="4" strokeLinecap="round" fill="none" />)
    parts.push(<path key={`d${i}`} d={d} stroke="#D9C29A" strokeWidth="1.6" strokeDasharray="2 6" strokeLinecap="round" fill="none" />)
    for (let j = 0; j < per; j++) {
      const t = (j + 1) / (per + 1)
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1
      const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y0
      const drop = [10, 20, 14, 24][k % 4]
      const r = [8, 10, 7, 9][k % 4]
      const c = k % BAUBLES.length
      parts.push(
        <g key={`b${k}`}>
          <path d={`M${x.toFixed(1)},${y.toFixed(1)} V${(y + drop).toFixed(1)}`} stroke="#D9C29A" strokeWidth="1.2" opacity="0.8" />
          <rect x={x - 2.6} y={y + drop - 2} width="5.2" height="4" rx="1" fill="#D9C29A" />
          <circle cx={x} cy={y + drop + r + 1} r={r} fill={`url(#${id}${c})`} />
        </g>,
      )
      k++
    }
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true" preserveAspectRatio="xMidYMin meet">
      <defs>
        {BAUBLES.map((c, i) => (
          <radialGradient key={c} id={`${id}${i}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="0.22" stopColor={c} />
            <stop offset="1" stopColor={c} />
          </radialGradient>
        ))}
      </defs>
      {parts}
    </svg>
  )
}
