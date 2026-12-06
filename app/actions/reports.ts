"use server"

import { requireAdminRole } from "@/lib/admin/guard"
import { lastDays, moneyBreakdown, moneyDaily, moneyTotals, rangeFromDates, type BreakdownRow, type DayRow, type MoneyTotals, type Range } from "@/lib/admin/money"

export interface Report {
  range: { start: string; end: string; days: number }
  totals: MoneyTotals
  /** Same length of time just before, for the change arrows. */
  previous: MoneyTotals
  daily: DayRow[]
  byOffer: BreakdownRow[]
  byPublisher: BreakdownRow[]
  byCountry: BreakdownRow[]
}

const PRESETS = new Set([1, 7, 30, 90])

/** Admin Reports: money and traffic for a period (UTC days), with breakdowns. */
export async function getReport(input: { days?: number; start?: string; end?: string }): Promise<Report> {
  await requireAdminRole()
  let range: Range | null = null
  if (input.start && input.end) range = rangeFromDates(input.start, input.end)
  if (!range) range = lastDays(input.days && PRESETS.has(input.days) ? input.days : 7)

  const span = range.to.getTime() - range.from.getTime()
  const prev = { from: new Date(range.from.getTime() - span), to: range.from }
  const [totals, previous, daily, byOffer, byPublisher, byCountry] = await Promise.all([
    moneyTotals(range),
    moneyTotals(prev),
    moneyDaily(range),
    moneyBreakdown(range, "offer"),
    moneyBreakdown(range, "publisher"),
    moneyBreakdown(range, "country"),
  ])
  return {
    range: {
      start: range.from.toISOString().slice(0, 10),
      end: new Date(range.to.getTime() - 86400000).toISOString().slice(0, 10),
      days: Math.round(span / 86400000),
    },
    totals,
    previous,
    daily,
    byOffer,
    byPublisher,
    byCountry,
  }
}
