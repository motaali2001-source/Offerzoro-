import { NextRequest } from "next/server"

// Resolves the visitor's 2-letter country code (ISO 3166-1 alpha-2, uppercase).
// Strategy:
//   1. Vercel / CDN geo headers (instant, no network) — works in production.
//   2. Cloudflare / common proxy geo headers.
//   3. IP-based geolocation lookup as a fallback (dev, self-hosted, embeds).
//   4. Optional explicit ?country= override for testing.
// Returns undefined if the country genuinely cannot be determined.

const HEADER_CANDIDATES = [
  "x-vercel-ip-country",
  "cf-ipcountry",
  "x-country-code",
  "x-geo-country",
]

function normalizeCountry(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const code = value.toUpperCase().trim()
  // Ignore placeholder/unknown values some CDNs send.
  if (code.length !== 2 || code === "XX" || code === "T1") return undefined
  return code
}

export function getClientIp(request: NextRequest): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    // First entry is the original client IP.
    const ip = forwarded.split(",")[0]?.trim()
    if (ip) return ip
  }
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    undefined
  )
}

function isPrivateIp(ip: string): boolean {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("172.16.") ||
    ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") ||
    ip.startsWith("172.19.") ||
    ip.startsWith("172.2") ||
    ip.startsWith("172.30.") ||
    ip.startsWith("172.31.") ||
    ip.startsWith("169.254.") ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    ip.startsWith("fe80")
  )
}

async function lookupCountryByIp(ip: string): Promise<string | undefined> {
  if (!ip || isPrivateIp(ip)) return undefined
  try {
    // Free, no-key IP geolocation. Short timeout so we never block offers.
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 1500)
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, {
      signal: controller.signal,
      headers: { "User-Agent": "OfferZoro-Offerwall/1.0" },
    })
    clearTimeout(timeout)
    if (!res.ok) return undefined
    const text = (await res.text()).trim()
    return normalizeCountry(text)
  } catch {
    return undefined
  }
}

// Most of our offers (e.g. SoFi) are US-based, so when a country genuinely
// cannot be determined we default to the US rather than showing "Unknown".
export const DEFAULT_COUNTRY = "US"

/** Public IP -> country lookup (returns undefined on failure). */
export async function geolocateCountryByIp(ip?: string | null): Promise<string | undefined> {
  if (!ip) return undefined
  const clean = ip.split(",")[0]?.trim()
  if (!clean) return undefined
  return lookupCountryByIp(clean)
}

/**
 * Resolve the best-known country for a CONVERSION.
 *   1) country captured at click time (edge geo header)
 *   2) IP -> country lookup on the click's stored IP
 *   3) DEFAULT_COUNTRY ("US")
 */
export async function resolveConversionCountry(
  clickCountry?: string | null,
  ip?: string | null,
): Promise<string> {
  const fromClick = normalizeCountry(clickCountry)
  if (fromClick) return fromClick

  const fromIp = await geolocateCountryByIp(ip)
  if (fromIp) return fromIp

  return DEFAULT_COUNTRY
}

/** Synchronous display fallback: null/empty -> "US" (uppercased otherwise). */
export function displayCountry(country?: string | null): string {
  return normalizeCountry(country) ?? DEFAULT_COUNTRY
}

/**
 * Detect the visitor's country for geo-targeting offers.
 * @param request   The incoming request (for headers / IP).
 * @param override  Optional explicit country code (e.g. from ?country=).
 */
export async function detectVisitorCountry(
  request: NextRequest,
  override?: string | null,
): Promise<string | undefined> {
  // 1. Explicit override (testing / server-side embeds).
  const fromOverride = normalizeCountry(override)
  if (fromOverride) return fromOverride

  // 2. Edge/CDN geo headers.
  for (const header of HEADER_CANDIDATES) {
    const fromHeader = normalizeCountry(request.headers.get(header))
    if (fromHeader) return fromHeader
  }

  // 3. IP-based lookup fallback.
  const ip = getClientIp(request)
  if (ip) {
    const fromIp = await lookupCountryByIp(ip)
    if (fromIp) return fromIp
  }

  return undefined
}
