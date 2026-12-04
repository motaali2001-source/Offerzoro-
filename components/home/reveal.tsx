"use client"

import React, { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"

/**
 * Fades and lifts its content in the first time it scrolls into view.
 * The hidden state lives in CSS ([data-reveal]) so the server HTML and the
 * first client render match; reduced-motion users and no-JS visitors see the
 * content straight away.
 */
export function Reveal({
  children,
  delay = 0,
  y = 20,
  className,
  as = "div",
}: {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
  as?: "div" | "li"
}) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setShown(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true)
          io.disconnect()
        }
      },
      // Start a little before the block reaches the screen, so it has finished
      // fading in by the time people actually look at it (no late pop-in).
      { rootMargin: "0px 0px 12% 0px", threshold: 0 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const Tag = as as "div"
  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      data-reveal=""
      data-shown={shown ? "true" : undefined}
      className={className}
      style={{ transitionDelay: `${delay}ms`, "--reveal-y": `${y}px` } as CSSProperties}
    >
      {children}
    </Tag>
  )
}

/**
 * For content that is visible on first load (the hero): a pure CSS entrance
 * that starts with the first paint, without waiting for JavaScript.
 */
export function Rise({
  children,
  delay = 0,
  y = 20,
  className,
}: {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
}) {
  return (
    <div className="home-rise" style={{ animationDelay: `${delay}ms`, "--rise-y": `${y}px` } as CSSProperties}>
      {className ? <div className={className}>{children}</div> : children}
    </div>
  )
}
