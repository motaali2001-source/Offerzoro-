"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

const FALLBACK_GRADIENTS = [
  "from-[#8F74FF] to-[#4A2BDE]",
  "from-[#38BDF8] to-[#1D4ED8]",
  "from-[#F472B6] to-[#BE185D]",
  "from-[#FBBF24] to-[#C2410C]",
  "from-[#34D399] to-[#047857]",
]

/**
 * Offer artwork from a partner network. Network images sometimes 404, so this
 * swaps in a tidy lettered tile instead of a broken-image icon.
 */
export function OfferIcon({
  src,
  name,
  className,
  eager = false,
}: {
  src?: string | null
  name: string
  className?: string
  /** Load straight away (for artwork that is on screen when the page opens). */
  eager?: boolean
}) {
  const [failed, setFailed] = useState(!src)
  const ref = useRef<HTMLImageElement>(null)

  // An image can fail before React hydrates, in which case onError never fires.
  useEffect(() => {
    const img = ref.current
    if (img && img.complete && img.naturalWidth === 0) setFailed(true)
  }, [])

  if (failed || !src) {
    const gradient = FALLBACK_GRADIENTS[(name.charCodeAt(0) || 0) % FALLBACK_GRADIENTS.length]
    return (
      <span
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center bg-gradient-to-br font-semibold text-white",
          gradient,
          className,
        )}
      >
        {name.charAt(0).toUpperCase()}
      </span>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  )
}
