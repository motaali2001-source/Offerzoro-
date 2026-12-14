"use server"

import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { requireAdminRole } from "@/lib/admin/guard"
import {
  lastDays,
  moneyBreakdown,
  moneyDaily,
  moneyTotals,
  rangeFromDates,
  type BreakdownRow,
  type DayRow,
  type MoneyFilter,
  type MoneyTotals,
  type Range,
} from "@/lib/admin/money"

export interface ReportFilter {
  affiliateId?: number | null
  offerId?: number | null
  country?: string | null
  network?: string | null
}

export interface ReportOptions {
  publishers: { id: number; name: string }[]
  offers: { id: number; name: string }[]
  networks: string[]
}

export interface Report {
  range: { start: string; end: string; days: number }
  filter: ReportFilter
  totals: MoneyTotals
  /** Same length of time just before, for the change arrows. */
  previous: MoneyTotals
  daily: DayRow[]
  byOffer: BreakdownRow[]
  byPublisher: BreakdownRow[]
  byCountry: BreakdownRow[]
  byNetwork: BreakdownRow[]
  options: ReportOptions
}

const PRESETS = new Set([1, 7, 30, 90])

async function options(): Promise<ReportOptions> {
  const [pubs, offers, nets] = await Promise.all([
    db.execute(sql`
      select a.id, a.name from affiliate a
      where a.status = 'active' or exists (select 1 from conversion c where c."affiliateId" = a.id)
      order by a.name limit 3000
    `),
    db.execute(sql`
      select o.id, o.name from offer o
      where o.status = 'active' or exists (select 1 from conversion c where c."offerId" = o.id)
      order by o.name limit 3000
    `),
    db.execute(sql`select distinct coalesce(nullif(lower("externalSource"), ''), 'direct') as n from offer order by 1`),
  ])
  return {
    publishers: (pubs.rows as { id: number; name: string }[]).map((p) => ({ id: Number(p.id), name: String(p.name) })),
    offers: (offers.rows as { id: number; name: string }[]).map((o) => ({ id: Number(o.id), name: String(o.name) })),
    networks: (nets.rows as { n: string }[]).map((r) => String(r.n === "internal" ? "direct" : r.n)).filter((v, i, a) => a.indexOf(v) === i),
  }
}

/** Admin Reports: money and traffic for a period (UTC days), with breakdowns and filters. */
export async function getReport(input: { days?: number; start?: string; end?: string } & ReportFilter): Promise<Report> {
  await requireAdminRole()
  let range: Range | null = null
  if (input.start && input.end) range = rangeFromDates(input.start, input.end)
  if (!range) range = lastDays(input.days && PRESETS.has(input.days) ? input.days : 7)
  const filter: MoneyFilter = {
    affiliateId: input.affiliateId ?? null,
    offerId: input.offerId ?? null,
    country: input.country ?? null,
    network: input.network ?? null,
  }

  const span = range.to.getTime() - range.from.getTime()
  const prev = { from: new Date(range.from.getTime() - span), to: range.from }
  const [totals, previous, daily, byOffer, byPublisher, byCountry, byNetwork, opts] = await Promise.all([
    moneyTotals(range, filter),
    moneyTotals(prev, filter),
    moneyDaily(range, filter),
    moneyBreakdown(range, "offer", 200, filter),
    moneyBreakdown(range, "publisher", 200, filter),
    moneyBreakdown(range, "country", 200, filter),
    moneyBreakdown(range, "network", 50, filter),
    options(),
  ])
  return {
    range: {
      start: range.from.toISOString().slice(0, 10),
      end: new Date(range.to.getTime() - 86400000).toISOString().slice(0, 10),
      days: Math.round(span / 86400000),
    },
    filter,
    totals,
    previous,
    daily,
    byOffer,
    byPublisher,
    byCountry,
    byNetwork,
    options: opts,
  }
}
