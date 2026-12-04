"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Counts up to `value` when it scrolls into view. The server renders the final
 * number, so the page reads correctly without JavaScript.
 *
 * It only animates numbers that start off screen (so a visible number never
 * flashes back to 0), and the width is reserved up front so text around it
 * doesn't shift while it counts.
 */
export function CountUp({ value, duration = 1400, className }: { value: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [display, setDisplay] = useState(value)
  const final = value.toLocaleString("en-US")

  useEffect(() => {
    const el = ref.current
    if (!el || value <= 0) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return
    // Already on screen when the page loads: leave the real number alone.
    const r = el.getBoundingClientRect()
    if (r.top < window.innerHeight && r.bottom > 0) return

    let raf = 0
    let started = false
    setDisplay(0) // off screen, so nobody sees this reset
    const io = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((e) => e.isIntersecting)) return
        started = true
        io.disconnect()
        const t0 = performance.now()
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / duration)
          const eased = 1 - Math.pow(1 - p, 3)
          setDisplay(Math.round(value * eased))
          if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [value, duration])

  return (
    <span ref={ref} className={className} style={{ display: "inline-block", minWidth: `${final.length}ch`, fontVariantNumeric: "tabular-nums" }}>
      {display.toLocaleString("en-US")}
    </span>
  )
}
