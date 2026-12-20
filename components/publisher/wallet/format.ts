/*
 * Money and date text for the Wallet, the same on the server and in the
 * browser (no locale or time zone guessing: dates arrive as India-time
 * YYYY-MM-DD strings).
 */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Amounts under a cent keep a third decimal so they don't read as $0.00. */
export function amountText(v: number, signed = true): string {
  const a = Math.abs(v)
  const digits = a > 0 && a < 0.01 ? 3 : 2
  const t = `$${a.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
  if (!signed || v === 0) return t
  return v > 0 ? `+${t}` : `\u2212${t}`
}

/** "$1.2k" for chart labels. */
export const shortMoney = (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `$${Math.round(v)}`)

const parts = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number)
  return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }
}

/** "Dec 15" */
export function shortDate(ymd: string): string {
  const p = parts(ymd)
  return `${MON[p.m - 1]} ${p.d}`
}

/** "Mon, Dec 28" */
export function weekdayDate(ymd: string): string {
  const p = parts(ymd)
  return `${WD[p.wd]}, ${MON[p.m - 1]} ${p.d}`
}

/** "December 2026" from "2026-12" */
export function monthTitle(ym: string): string {
  const [y, m] = ym.split("-").map(Number)
  return `${MONTH[m - 1]} ${y}`
}

/** "December" from "2026-12" */
export function monthName(ym: string): string {
  return MONTH[Number(ym.split("-")[1]) - 1]
}

/** "Dec" from "2026-12" */
export function monthShort(ym: string): string {
  return MON[Number(ym.split("-")[1]) - 1]
}

export function addDays(ymd: string, n: number): string {
  const p = parts(ymd)
  return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10)
}

/** "Today", "Yesterday", or "Tue, Dec 15" */
export function dayTitle(ymd: string, today: string): string {
  if (ymd === today) return "Today"
  if (ymd === addDays(today, -1)) return "Yesterday"
  return weekdayDate(ymd)
}
