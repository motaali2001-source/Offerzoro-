import Link from "next/link"
import { cn } from "@/lib/utils"

/** The red ribbon above the site header while the Christmas season runs. */
export function FestiveRibbon({ className }: { className?: string }) {
  return (
    <div className={cn("relative z-[51] bg-[#C62833] text-white", className)}>
      <p className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-5 py-2 text-center text-[13.5px] leading-snug sm:px-8">
        <span>
          <b className="font-semibold">Christmas boost:</b> let your users earn up to 2× coins on every offer, until 6 January.
        </span>
        <Link href="/publisher#christmas-boost" className="font-semibold underline decoration-white/50 underline-offset-[3px] hover:decoration-white">
          Switch it on
        </Link>
      </p>
    </div>
  )
}

/** Light snow over a dark hero. Positions are fixed so server and browser agree. */
export function Snowfall({ count = 28, height = 620, className }: { count?: number; height?: number; className?: string }) {
  const flakes = Array.from({ length: count }, (_, i) => {
    const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280
    return {
      left: `${(r(1) * 100).toFixed(2)}%`,
      size: 2 + Math.round(r(2) * 3),
      duration: 9 + r(3) * 9,
      delay: -r(4) * 18,
      opacity: 0.35 + r(5) * 0.5,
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

/** The garland the hero's prize tickets hang from: a drooping strand with baubles. */
export function Garland({ className }: { className?: string }) {
  const baubles = [
    { x: 40, y: 22, c: "#C62833" },
    { x: 130, y: 52, c: "#F5C33B" },
    { x: 220, y: 70, c: "#C62833" },
    { x: 310, y: 74, c: "#F5C33B" },
    { x: 400, y: 62, c: "#C62833" },
    { x: 490, y: 34, c: "#F5C33B" },
  ]
  return (
    <svg viewBox="0 0 540 96" className={className} aria-hidden fill="none">
      <path d="M0 10 C 140 92, 400 104, 540 12" stroke="#1E5A41" strokeWidth="10" strokeLinecap="round" />
      <path d="M0 10 C 140 92, 400 104, 540 12" stroke="#2E7A58" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      {baubles.map((b, i) => (
        <g key={i}>
          <circle cx={b.x} cy={b.y + 9} r="8" fill={b.c} />
          <circle cx={b.x - 2.5} cy={b.y + 6.5} r="2.2" fill="#fff" opacity=".55" />
        </g>
      ))}
    </svg>
  )
}
