/**
 * Dollars for display. Amounts under $1 keep up to 4 decimals so milestone
 * payouts read as they were earned ($0.014, not $0.01); larger amounts show
 * cents.
 */
export function formatMoney(value: number | string | null | undefined, opts: { sign?: boolean } = {}): string {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? "0"))
  const v = Number.isFinite(n) ? n : 0
  const abs = Math.abs(v)
  const body = abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: abs < 1 ? 4 : 2 })
  const sign = v < 0 ? "-" : opts.sign && v > 0 ? "+" : ""
  return `${sign}$${body}`
}
