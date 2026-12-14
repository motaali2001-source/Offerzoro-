/** Display names for offer sources ("direct" = OfferZoro's own offers). */
const NAMES: Record<string, string> = {
  adbreak: "AdBreak Media",
  torox: "Torox",
  trafficicon: "Traffic Icon",
  lootably: "Lootably",
  gemiad: "GemiAd",
  direct: "Direct offers",
  internal: "Direct offers",
}

export function networkName(key: string | null | undefined): string {
  const k = (key || "direct").toLowerCase()
  return NAMES[k] ?? k.charAt(0).toUpperCase() + k.slice(1)
}

/** Short form for tight table cells. */
export function networkShort(key: string | null | undefined): string {
  const k = (key || "").toLowerCase()
  return !k || k === "internal" || k === "direct" ? "Direct" : k === "adbreak" ? "AdBreak" : networkName(k)
}

/** Categories network offers use (so walls group hand-added offers the same way). */
export const OFFER_CATEGORIES = ["Apps", "Gaming", "Surveys", "Sign Up", "Finance", "Shopping", "Videos", "Other"] as const
