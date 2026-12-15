// Reading amounts from network reports, shared by the upload page (browser)
// and the server. "10 EUR", "€10", "$1,234.50", "1.234,50", "0,45".

const PLACEHOLDER = /^(-|—|n\/?a|null|none|undefined|\{.*\}|\[.*\])$/i

/** A cell's text, or null when it's empty or a placeholder ("-", "n/a", "{sub1}"). */
export function text(v: string | null | undefined, max = 200): string | null {
  if (v === null || v === undefined) return null
  const t = String(v).trim()
  if (!t || PLACEHOLDER.test(t)) return null
  return t.slice(0, max)
}

/**
 * "$1,234.50", "1.234,50", "0,45", "1.2 USD" -> "1234.5", "1234.5", "0.45", "1.2".
 * Null when there's no number.
 */
export function normalizeAmount(v: string | null | undefined): number | null {
  const t = text(v, 40)
  if (!t) return null
  let s = t.replace(/[^\d.,-]/g, "")
  if (!/\d/.test(s)) return null
  const neg = s.startsWith("-") || /^\(.*\)$/.test(t.trim())
  s = s.replace(/-/g, "")
  const dot = s.lastIndexOf(".")
  const comma = s.lastIndexOf(",")
  if (dot >= 0 && comma >= 0) {
    s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "")
  } else if (comma >= 0) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(/,/g, ".")
  }
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return (neg ? -1 : 1) * Math.round(n * 10000) / 10000
}

const SYMBOLS: Record<string, string> = { "$": "USD", "€": "EUR", "£": "GBP", "₹": "INR", "¥": "JPY", "₽": "RUB", "₺": "TRY", "₩": "KRW", "R$": "BRL" }

/**
 * The amount and its currency: "10 EUR", "€10", "$0.45", "0,45" (with a
 * currency column, or US dollars when nothing says otherwise).
 */
export function parseMoney(cell: string | null | undefined, currencyCell?: string | null): { amount: number | null; currency: string } {
  const raw = (cell ?? "").trim()
  const col = text(currencyCell, 10)?.toUpperCase() ?? null
  let currency = col && /^[A-Z]{3}$/.test(col) ? col : null
  if (!currency) {
    const code = /\b([A-Za-z]{3})\b/.exec(raw.replace(/\d/g, " "))?.[1]?.toUpperCase()
    if (code && code !== "UND" && /^[A-Z]{3}$/.test(code)) currency = code
  }
  if (!currency) {
    const sym = Object.keys(SYMBOLS).sort((a, b) => b.length - a.length).find((k) => raw.includes(k))
    currency = sym ? SYMBOLS[sym] : "USD"
  }
  return { amount: normalizeAmount(raw), currency }
}

