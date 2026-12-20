/*
 * Ledger shapes and filters, kept free of server code so the Wallet's
 * browser components can use them. The queries live in ledger.ts.
 */

export type LedgerKind = "earning" | "bonus" | "review" | "reversal" | "referral" | "adjustment" | "payout" | "returned"
export type LedgerFilter = "all" | "earnings" | "bonuses" | "referrals" | "reversals" | "payouts"
export const LEDGER_FILTERS: { key: LedgerFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "earnings", label: "Earnings" },
  { key: "bonuses", label: "Bonuses" },
  { key: "referrals", label: "Referrals" },
  { key: "reversals", label: "Reversals" },
  { key: "payouts", label: "Payouts" },
]

export type LedgerPeriod = "all" | "this-month" | "last-month" | "90d" | "year"
export const LEDGER_PERIODS: { key: LedgerPeriod; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "90d", label: "Last 90 days" },
  { key: "year", label: "This year" },
]

export interface LedgerEntry {
  id: string
  at: string
  /** YYYY-MM-DD and "7:17 AM", in India time (the panel's money calendar). */
  day: string
  time: string
  kind: LedgerKind
  /** Where an earning came from. */
  source: "offerwall" | "smart" | "link" | null
  title: string
  detail: string
  amount: number
  /** False for conversions still in review: listed, not yet in the balance. */
  counts: boolean
  balanceAfter: number
  /** Payout status (pending, completed, rejected…) or null. */
  status: string | null
  image: string | null
  /** The details shown when the line is opened. */
  facts: [string, string][]
  /** Receipt for a payout that was paid. */
  receipt: string | null
}

export interface LedgerPage {
  entries: LedgerEntry[]
  total: number
  /** Money in and out per month (YYYY-MM) for the months on this page. */
  months: Record<string, { in: number; out: number }>
}
