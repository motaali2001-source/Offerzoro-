/**
 * Small, shared pieces of the end-user offerwall's look: the reward currency
 * glyph and the colour helpers that turn a publisher's accent colour into
 * readable text and soft tints on both the light and dark wall themes.
 */

function channels(color: string): [number, number, number] | null {
  const hex = color.trim().replace("#", "")
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  return [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16) / 255) as [number, number, number]
}

function luminance(color: string): number | null {
  const rgb = channels(color)
  if (!rgb) return null
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
}

/** Readable text colour on top of the publisher's accent colour. */
export function textOn(color: string): string {
  const l = luminance(color)
  if (l === null) return "#ffffff"
  return l > 0.45 ? "#0F1222" : "#ffffff"
}

/** The accent colour at a given strength over a transparent background. */
export const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`

/** The accent colour adjusted so it stays readable as text on the wall's own background. */
export function accentInk(color: string, dark: boolean): string {
  const l = luminance(color) ?? 0.2
  if (dark) return l < 0.12 ? `color-mix(in srgb, ${color} 55%, #ffffff)` : `color-mix(in srgb, ${color} 82%, #ffffff)`
  return l > 0.35 ? `color-mix(in srgb, ${color} 55%, #000000)` : `color-mix(in srgb, ${color} 90%, #000000)`
}

/** A flat glyph for the wall's reward currency. Draws in currentColor. */
export function CurrencyToken({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="10" r="8.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 5.8 11.2 8.8 14.2 10 11.2 11.2 10 14.2 8.8 11.2 5.8 10 8.8 8.8Z" fill="currentColor" />
    </svg>
  )
}
