"use client"

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/*
 * Small pieces of motion for the publisher panel. Each one leaves the page
 * exactly as the server drew it when someone asks their device for less
 * motion, and none of them changes layout.
 */

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect

function wantsCalm() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

type Parsed = { pre: string; value: number; decimals: number; post: string; grouped: boolean }

/** "$1,943.29" → { pre: "$", value: 1943.29, decimals: 2 }. Only plain figures: no dates, no words before the number. */
function parseFigure(text: string): Parsed | null {
  const m = text.match(/^([^\dA-Za-z-]{0,3})(\d[\d,]*(?:\.\d+)?)([\s%×x+/A-Za-z]{0,14})$/)
  if (!m) return null
  const raw = m[2]
  const value = parseFloat(raw.replace(/,/g, ""))
  if (!Number.isFinite(value)) return null
  return { pre: m[1], value, decimals: raw.includes(".") ? raw.split(".")[1].length : 0, post: m[3], grouped: raw.includes(",") }
}

function formatFigure(p: Parsed, v: number) {
  return (
    p.pre +
    v.toLocaleString("en-US", { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals, useGrouping: p.grouped }) +
    p.post
  )
}

/**
 * A figure that counts up from zero the first time it shows, and glides from
 * the old value to the new one when live numbers refresh. Pass the formatted
 * text the server would show ("$746.39", "1,392", "16.7%").
 */
export function CountUp({ children, className, duration = 1150 }: { children: ReactNode; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const last = useRef<number | null>(null)
  const text = typeof children === "string" ? children : typeof children === "number" ? String(children) : null

  useBeforePaint(() => {
    const el = ref.current
    if (!el) return
    const reveal = () => el.setAttribute("data-live", "")
    const parsed = text != null ? parseFigure(text.trim()) : null
    const before = last.current
    last.current = parsed ? parsed.value : null
    const node = el.firstChild
    if (!parsed || !(node instanceof Text) || wantsCalm()) {
      reveal()
      return
    }
    // Still hidden (first load, or this page just opened) and on screen: start
    // from zero. Already visible: only animate a change in value.
    const hidden = getComputedStyle(el).opacity === "0"
    const onScreen = el.getBoundingClientRect().top < window.innerHeight * 1.15
    let from: number
    if (before != null && before !== parsed.value) from = before
    else if (before == null && hidden && onScreen) from = 0
    else {
      reveal()
      return
    }
    const p = parsed
    const span = before != null ? 750 : duration
    node.nodeValue = formatFigure(p, from)
    reveal()
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / span)
      const eased = 1 - Math.pow(1 - t, 4)
      node.nodeValue = t < 1 ? formatFigure(p, from + (p.value - from) * eased) : text
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      node.nodeValue = text
    }
  }, [text, duration])

  if (text == null) return <>{children}</>
  return (
    <span ref={ref} className={cn("pz-count", className)}>
      {text}
    </span>
  )
}

/**
 * Drop inside a metal card: a band of light sweeps across once, then on a
 * computer the light follows the pointer and the card tilts slightly.
 */
export function MetalLight() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const glare = ref.current
    const card = glare?.parentElement
    if (!glare || !card || wantsCalm()) return
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return
    let raf = 0
    const set = (k: string, v: string) => card.style.setProperty(k, v)
    const move = (e: PointerEvent) => {
      const r = card.getBoundingClientRect()
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        set("--pz-mx", `${(x * 100).toFixed(1)}%`)
        set("--pz-my", `${(y * 100).toFixed(1)}%`)
        set("--pz-rx", `${((0.5 - y) * 5).toFixed(2)}deg`)
        set("--pz-ry", `${((x - 0.5) * 7).toFixed(2)}deg`)
        set("--pz-glare", "1")
      })
    }
    const enter = () => card.setAttribute("data-tilting", "")
    const leave = () => {
      cancelAnimationFrame(raf)
      card.removeAttribute("data-tilting")
      set("--pz-rx", "0deg")
      set("--pz-ry", "0deg")
      set("--pz-glare", "0")
    }
    card.addEventListener("pointerenter", enter)
    card.addEventListener("pointermove", move)
    card.addEventListener("pointerleave", leave)
    return () => {
      cancelAnimationFrame(raf)
      card.removeEventListener("pointerenter", enter)
      card.removeEventListener("pointermove", move)
      card.removeEventListener("pointerleave", leave)
    }
  }, [])
  return <span ref={ref} aria-hidden="true" className="pz-glare" />
}
