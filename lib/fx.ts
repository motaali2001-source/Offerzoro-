// Exchange rates for reading network reports in other currencies: the
// European Central Bank's daily reference rates through Frankfurter (free,
// no key). Kept for 6 hours. Only ever used to prefill a rate the admin can
// change; nothing is converted without them seeing it.

export interface UsdRates {
  /** US dollars per one unit of each currency, e.g. { EUR: 1.1702 }. */
  rates: Record<string, number>
  /** The ECB date the rates are from (YYYY-MM-DD), or null when unavailable. */
  date: string | null
}

let cache: { at: number; value: UsdRates } | null = null
const KEEP_MS = 6 * 60 * 60 * 1000

const SOURCES = ["https://api.frankfurter.dev/v1/latest?base=USD", "https://api.frankfurter.app/latest?from=USD"]

async function fetchRates(): Promise<UsdRates> {
  for (const url of SOURCES) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { accept: "application/json" }, cache: "no-store" })
      if (!res.ok) continue
      const data = (await res.json()) as { date?: string; rates?: Record<string, number> }
      const rates: Record<string, number> = {}
      for (const [code, perUsd] of Object.entries(data.rates ?? {})) {
        // The API gives units per dollar; we need dollars per unit.
        if (/^[A-Z]{3}$/.test(code) && typeof perUsd === "number" && perUsd > 0) rates[code] = Math.round((1 / perUsd) * 1e6) / 1e6
      }
      if (Object.keys(rates).length) return { rates, date: typeof data.date === "string" ? data.date : null }
    } catch {
      /* try the next source */
    }
  }
  return { rates: {}, date: null }
}

/** Today's rates, or empty when the rate service can't be reached. */
export async function usdRates(): Promise<UsdRates> {
  if (cache && Date.now() - cache.at < KEEP_MS && cache.value.date) return cache.value
  const value = await fetchRates()
  if (value.date) cache = { at: Date.now(), value }
  return value
}
