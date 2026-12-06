"use client"

import { useEffect } from "react"

/**
 * Lets the soft light on `.mn-spot` cards follow the pointer. One listener
 * for the whole page; does nothing on touch screens.
 */
export function SpotlightTracker() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return
    let frame = 0
    const onMove = (event: PointerEvent) => {
      const target = event.target as Element | null
      const card = target?.closest?.(".mn-spot") as HTMLElement | null
      if (!card) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect()
        card.style.setProperty("--mx", `${event.clientX - box.left}px`)
        card.style.setProperty("--my", `${event.clientY - box.top}px`)
      })
    }
    document.addEventListener("pointermove", onMove, { passive: true })
    return () => {
      document.removeEventListener("pointermove", onMove)
      cancelAnimationFrame(frame)
    }
  }, [])
  return null
}
