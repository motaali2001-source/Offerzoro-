// Payout methods, settings and the schedule. Shared by server and client
// code (no database access here).

export const METHODS = ["paypal", "upi", "bank", "usdt"] as const
export type MethodKey = (typeof METHODS)[number]

export interface MethodField {
  key: string
  label: string
  placeholder?: string
  options?: string[]
  /** Returns an error message, or null when the value is fine. */
  validate?: (v: string) => string | null
}

const required = (label: string) => (v: string) => (v.trim() ? null : `Enter your ${label.toLowerCase()}`)

export const METHOD_INFO: Record<MethodKey, { label: string; short: string; blurb: string; fields: MethodField[] }> = {
  paypal: {
    label: "PayPal",
    short: "PayPal",
    blurb: "Sent to your PayPal email. Works in most countries.",
    fields: [
      {
        key: "email",
        label: "PayPal email",
        placeholder: "you@example.com",
        validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : "Enter the email of your PayPal account"),
      },
    ],
  },
  upi: {
    label: "UPI",
    short: "UPI",
    blurb: "Instant to any Indian bank account through your UPI ID.",
    fields: [
      {
        key: "vpa",
        label: "UPI ID",
        placeholder: "name@okhdfcbank",
        validate: (v) => (/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/.test(v.trim()) ? null : "Enter a UPI ID like name@okhdfcbank"),
      },
      { key: "name", label: "Name on the account", placeholder: "As shown in your UPI app", validate: required("Name on the account") },
    ],
  },
  bank: {
    label: "Bank transfer",
    short: "Bank",
    blurb: "Direct to your bank account (NEFT/IMPS in India, or SWIFT).",
    fields: [
      { key: "accountName", label: "Account holder name", placeholder: "Full name on the account", validate: required("Account holder name") },
      {
        key: "accountNumber",
        label: "Account number / IBAN",
        placeholder: "0000 0000 0000",
        validate: (v) => (/^[A-Za-z0-9 \-]{6,40}$/.test(v.trim()) ? null : "Enter a valid account number or IBAN"),
      },
      {
        key: "code",
        label: "IFSC or SWIFT code",
        placeholder: "HDFC0001234",
        validate: (v) =>
          /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(v.trim()) || /^[A-Za-z]{6}[A-Za-z0-9]{2}([A-Za-z0-9]{3})?$/.test(v.trim()) ? null : "Enter an IFSC (e.g. HDFC0001234) or SWIFT code",
      },
      { key: "bankName", label: "Bank name", placeholder: "HDFC Bank", validate: required("Bank name") },
    ],
  },
  usdt: {
    label: "USDT (crypto)",
    short: "USDT",
    blurb: "Tether stablecoin to your wallet. Double-check the network.",
    fields: [
      { key: "network", label: "Network", options: ["TRC20 (Tron)", "BEP20 (BNB Chain)", "ERC20 (Ethereum)"], validate: required("Network") },
      {
        key: "address",
        label: "Wallet address",
        placeholder: "T… or 0x…",
        validate: (v) => (/^(T[1-9A-HJ-NP-Za-km-z]{33}|0x[a-fA-F0-9]{40})$/.test(v.trim()) ? null : "Enter a valid TRC20 (T…) or BEP20/ERC20 (0x…) address"),
      },
    ],
  },
}

export interface MethodConfig {
  enabled: boolean
  minimum: number
  feeFixed: number
  feePercent: number
}

export interface PayoutSettings {
  frequency: "monthly" | "weekly"
  /** Days of the month payouts are created (1–28). */
  monthDays: number[]
  /** Day of the week for weekly payouts (0 = Sunday). */
  weekday: number
  /** Only earnings from conversions at least this many days old are paid. */
  holdDays: number
  /** Lowest payout for any method (a method can ask for more). */
  minimum: number
  /** Create payouts automatically on schedule days. */
  autoCreate: boolean
  /**
   * The next payout date picked on the calendar (YYYY-MM-DD, India time), or
   * null to follow the schedule. Schedule days before it are skipped; after
   * it, payouts follow the schedule again.
   */
  nextDate: string | null
  methods: Record<MethodKey, MethodConfig>
  /** "Withdraw now": publishers take their unlocked money before the payout day, for a fee. */
  early: EarlySettings
}

export interface EarlySettings {
  enabled: boolean
  /** Fee on an early withdrawal, on top of the method's own fee. */
  feePercent: number
  feeFixed: number
  /** Lowest early withdrawal; the method's minimum still applies when it is higher. */
  minimum: number
}

export const DEFAULT_PAYOUT_SETTINGS: PayoutSettings = {
  frequency: "monthly",
  monthDays: [1, 15],
  weekday: 1,
  holdDays: 15,
  minimum: 10,
  autoCreate: true,
  nextDate: null,
  methods: {
    paypal: { enabled: true, minimum: 50, feeFixed: 0, feePercent: 0 },
    upi: { enabled: true, minimum: 10, feeFixed: 0, feePercent: 0 },
    bank: { enabled: true, minimum: 100, feeFixed: 0, feePercent: 0 },
    usdt: { enabled: true, minimum: 50, feeFixed: 1, feePercent: 0 },
  },
  early: { enabled: true, feePercent: 2, feeFixed: 0, minimum: 10 },
}

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => {
  const x = typeof n === "number" ? n : Number.parseFloat(String(n))
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback
}

/** Fills gaps and keeps every value in range (used on read and on save). */
export function normalizeSettings(input: Partial<PayoutSettings> | null | undefined): PayoutSettings {
  const d = DEFAULT_PAYOUT_SETTINGS
  const s = input ?? {}
  const days = Array.isArray(s.monthDays) ? [...new Set(s.monthDays.map((x) => Math.round(clamp(x, 1, 28, 1))))].sort((a, b) => a - b) : d.monthDays
  const methods = {} as Record<MethodKey, MethodConfig>
  for (const k of METHODS) {
    const m = (s.methods as Record<string, Partial<MethodConfig>> | undefined)?.[k] ?? {}
    methods[k] = {
      enabled: typeof m.enabled === "boolean" ? m.enabled : d.methods[k].enabled,
      minimum: Math.round(clamp(m.minimum, 0, 100000, d.methods[k].minimum) * 100) / 100,
      feeFixed: Math.round(clamp(m.feeFixed, 0, 1000, d.methods[k].feeFixed) * 100) / 100,
      feePercent: Math.round(clamp(m.feePercent, 0, 20, d.methods[k].feePercent) * 100) / 100,
    }
  }
  return {
    frequency: s.frequency === "weekly" ? "weekly" : "monthly",
    monthDays: days.length ? days : d.monthDays,
    weekday: Math.round(clamp(s.weekday, 0, 6, d.weekday)),
    holdDays: Math.round(clamp(s.holdDays, 0, 90, d.holdDays)),
    minimum: Math.round(clamp(s.minimum, 0, 100000, d.minimum) * 100) / 100,
    autoCreate: typeof s.autoCreate === "boolean" ? s.autoCreate : d.autoCreate,
    nextDate: validYmd(s.nextDate) ? s.nextDate : null,
    methods,
    early: {
      enabled: typeof s.early?.enabled === "boolean" ? s.early.enabled : d.early.enabled,
      feePercent: Math.round(clamp(s.early?.feePercent, 0, 20, d.early.feePercent) * 100) / 100,
      feeFixed: Math.round(clamp(s.early?.feeFixed, 0, 1000, d.early.feeFixed) * 100) / 100,
      minimum: Math.round(clamp(s.early?.minimum, 0, 100000, d.early.minimum) * 100) / 100,
    },
  }
}

/** The early-withdrawal fee on an amount (the method's fee is separate). */
export function earlyFeeFor(s: PayoutSettings, amount: number): number {
  return Math.round((s.early.feeFixed + (amount * s.early.feePercent) / 100) * 100) / 100
}

/** A real calendar date written as YYYY-MM-DD. */
export function validYmd(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split("-").map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

export function methodMinimum(s: PayoutSettings, method: MethodKey): number {
  return Math.max(s.minimum, s.methods[method].minimum)
}

export function feeFor(s: PayoutSettings, method: MethodKey, amount: number): number {
  const m = s.methods[method]
  return Math.round((m.feeFixed + (amount * m.feePercent) / 100) * 100) / 100
}

// ---------------------------------------------------------------- schedule --

/** Payout dates follow India time. */
export const PAYOUT_TZ = "Asia/Kolkata"

/** Today's date in India as YYYY-MM-DD. */
export function todayInTz(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PAYOUT_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now)
}

function partsOf(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number)
  return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }
}

/** A day the repeating schedule (days of the month or weekday) pays on. */
export function isScheduleDay(s: PayoutSettings, ymd: string): boolean {
  const p = partsOf(ymd)
  return s.frequency === "weekly" ? p.dow === s.weekday : s.monthDays.includes(p.d)
}

/**
 * A payout day: the date picked on the calendar, or a schedule day. Schedule
 * days before a picked date are skipped (the picked date is the next payout).
 */
export function isRunDay(s: PayoutSettings, ymd: string): boolean {
  if (s.nextDate) {
    if (ymd === s.nextDate) return true
    if (ymd < s.nextDate) return false
  }
  return isScheduleDay(s, ymd)
}

/** `ymd` moved by `days` (YYYY-MM-DD). */
export function addDays(ymd: string, days: number): string {
  const p = partsOf(ymd)
  return new Date(Date.UTC(p.y, p.m - 1, p.d) + days * 86400000).toISOString().slice(0, 10)
}

/** The next payout date on or after `from` (YYYY-MM-DD, India time). */
export function nextRunDate(s: PayoutSettings, from = todayInTz(), includeToday = true): string {
  const p = partsOf(from)
  const start = new Date(Date.UTC(p.y, p.m - 1, p.d))
  for (let i = includeToday ? 0 : 1; i < 400; i++) {
    const d = new Date(start.getTime() + i * 86400000)
    const ymd = d.toISOString().slice(0, 10)
    if (isRunDay(s, ymd)) return ymd
  }
  return from
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/** "Every 1st and 15th of the month" / "Every Monday". */
export function scheduleLabel(s: PayoutSettings): string {
  if (s.frequency === "weekly") return `Every ${WEEKDAYS[s.weekday]}`
  const days = s.monthDays.map(ordinal)
  const list = days.length > 1 ? `${days.slice(0, -1).join(", ")} and ${days[days.length - 1]}` : days[0]
  return `Every ${list} of the month`
}

export function formatRunDate(ymd: string): string {
  const p = partsOf(ymd)
  return new Date(Date.UTC(p.y, p.m - 1, p.d)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })
}

export { WEEKDAYS }

// ----------------------------------------------------------------- details --

/** Older accounts stored "crypto" and a plain string; read both shapes. */
export function normalizeMethod(raw: string | null | undefined): MethodKey | null {
  const m = String(raw || "").toLowerCase()
  if (m === "crypto" || m === "usdt") return "usdt"
  if (m === "bank" || m === "bank_transfer") return "bank"
  if (m === "paypal" || m === "upi") return m
  return null
}

export function parseDetails(method: MethodKey, raw: string | null | undefined): Record<string, string> {
  const text = String(raw || "").trim()
  if (!text) return {}
  try {
    const obj = JSON.parse(text)
    if (obj && typeof obj === "object") return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, String(v ?? "")]))
  } catch {
    /* older plain text */
  }
  if (method === "paypal") return { email: text }
  if (method === "usdt") return { address: text, network: "" }
  if (method === "upi") return { vpa: text, name: "" }
  return { accountName: "", accountNumber: text, code: "", bankName: "" }
}

const tail = (v: string, n = 4) => (v.length > n ? v.slice(-n) : v)

/** A short, partly hidden description of where money goes. */
export function maskDetails(method: MethodKey, details: Record<string, string>): string {
  if (method === "paypal") {
    const [u, d] = (details.email || "").split("@")
    return u ? `${u.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, u.length - 2)))}@${d ?? ""}` : "PayPal"
  }
  if (method === "upi") {
    const [u, d] = (details.vpa || "").split("@")
    return u ? `${u.slice(0, 2)}•••@${d ?? ""}` : "UPI"
  }
  if (method === "bank") {
    const num = (details.accountNumber || "").replace(/\s/g, "")
    return `${details.bankName || "Bank"} ••••${tail(num)}`
  }
  const a = details.address || ""
  return a ? `${(details.network || "").split(" ")[0] || "USDT"} ${a.slice(0, 5)}…${a.slice(-4)}` : "USDT"
}

/** Every field in one readable line, for the admin who sends the money. */
export function detailsLine(method: MethodKey, details: Record<string, string>): string {
  if (method === "paypal") return details.email || ""
  if (method === "upi") return [details.vpa, details.name].filter(Boolean).join(" · ")
  if (method === "bank") return [details.accountName, details.accountNumber, details.code, details.bankName].filter(Boolean).join(" · ")
  return [details.network, details.address].filter(Boolean).join(" · ")
}
