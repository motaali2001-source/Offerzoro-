import { sql, type SQL } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { maskDetails, METHOD_INFO, normalizeMethod, parseDetails, PAYOUT_TZ } from "@/lib/payouts/config"
import { LEDGER_PERIODS, type LedgerEntry, type LedgerFilter, type LedgerKind, type LedgerPage, type LedgerPeriod } from "@/lib/payouts/ledger-types"

/*
 * The publisher's ledger: every movement of money on their balance, newest
 * first, each with the balance right after it. It is read from the same
 * records that change the balance (approved conversions, reversals,
 * adjustments and referral credits, payouts and payouts that came back), so
 * it always adds up to the balance shown at the top of the Wallet. A level
 * bonus is part of its conversion's payout: the ledger shows it as its own
 * line and the conversion line without it. Conversions still in review are
 * listed but don't count until they're approved.
 */

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const num = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const round = (v: number) => Math.round(v * 10000) / 10000
/** Database times are UTC; the driver hands them over as Dates or as text. */
const toIso = (v: unknown) => (v instanceof Date ? v : new Date(String(v))).toISOString()

export { LEDGER_FILTERS, LEDGER_PERIODS } from "@/lib/payouts/ledger-types"
export type { LedgerEntry, LedgerFilter, LedgerKind, LedgerPage, LedgerPeriod } from "@/lib/payouts/ledger-types"

const KINDS: Record<LedgerFilter, LedgerKind[] | null> = {
  all: null,
  earnings: ["earning", "review"],
  bonuses: ["bonus"],
  referrals: ["referral"],
  reversals: ["reversal"],
  payouts: ["payout", "returned"],
}

const SOURCE_LABEL: Record<string, string> = { offerwall: "Offerwall", smart: "Smart link", link: "Tracking link" }

function entriesSql(affiliateId: number): SQL {
  // Every line of money for this publisher, in one list. Earnings and reviews
  // carry their click ID; where the click came from is looked up afterwards,
  // for the lines actually shown.
  return sql`
    credited as materialized (
      select c."id", c."createdAt", c."payout", c."status", c."clickId", c."offerId", c."offerName"
      from "conversion" c
      where c."affiliateId" = ${affiliateId} and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
        and (c."status" = 'approved' or c."id" in (select k."conversionId" from "chargeback" k where k."conversionId" is not null))
    ),
    e as (
      select 'c' || c."id" as id, c."createdAt" as at, 1 as ord, 'earning' as kind,
        coalesce(c."offerName", o."name", 'Offer') as title, c."clickId" as click_id,
        c."payout"::numeric - coalesce(b."amount", 0)::numeric as amount, true as counts, null::text as status, o."image" as image,
        null::jsonb as extra
      from credited c
      left join "offer" o on o."id" = c."offerId"
      left join "conversion_bonus" b on b."conversion_id" = c."id"
      union all
      select 'b' || c."id", c."createdAt", 2, 'bonus', b."level_name" || ' level bonus', null,
        b."amount"::numeric, true, null, null, jsonb_build_object('pct', b."pct", 'offer', coalesce(c."offerName", o."name", 'Offer'))
      from "conversion_bonus" b join credited c on c."id" = b."conversion_id" left join "offer" o on o."id" = c."offerId"
      union all
      select 'p' || c."id", c."createdAt", 1, 'review', coalesce(c."offerName", o."name", 'Offer'), c."clickId",
        c."payout"::numeric, false, 'review', o."image", null
      from "conversion" c
      left join "offer" o on o."id" = c."offerId"
      where c."affiliateId" = ${affiliateId} and c."status" = 'pending' and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      union all
      select 'r' || k."id", k."createdAt", 3, 'reversal', coalesce(c."offerName", o."name", 'Offer'), null,
        -k."amount"::numeric, true, null, o."image", jsonb_build_object('reason', k."reason")
      from "chargeback" k left join "conversion" c on c."id" = k."conversionId" left join "offer" o on o."id" = k."offerId"
      where k."affiliateId" = ${affiliateId} and k."status" = 'approved'
      union all
      select 'a' || x."id", (x."created_at" at time zone 'UTC'), 1,
        case when x."created_by_name" = 'Referral program' then 'referral' else 'adjustment' end,
        coalesce(x."reason", 'Adjustment'), null, x."amount"::numeric, true, null, null, jsonb_build_object('by', x."created_by_name")
      from "balance_adjustment" x where x."affiliate_id" = ${affiliateId}
      union all
      select 'o' || p."id", p."createdAt", 1, 'payout', 'Payout', null, -p."amount"::numeric, true, p."status", null,
        jsonb_build_object('method', p."method", 'details', p."payoutDetails", 'fee', p."fee", 'early', p."early_fee", 'kind', p."kind", 'ref', coalesce(p."reference", p."transactionId"))
      from "payout" p where p."affiliateId" = ${affiliateId}
      union all
      select 'q' || p."id", coalesce(p."processedAt", p."updatedAt"), 1, 'returned', 'Payout returned', null, p."amount"::numeric, true, 'returned', null,
        jsonb_build_object('reason', p."reject_reason")
      from "payout" p where p."affiliateId" = ${affiliateId} and p."status" = 'rejected'
    )
  `
}

const usd = (v: number) => `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const ref = (id: unknown) => `#${String(id).slice(1)}`

function describe(r: Record<string, unknown>): { title: string; detail: string; facts: [string, string][]; receipt: string | null } {
  const kind = String(r.kind) as LedgerKind
  const extra = (r.extra ?? {}) as Record<string, unknown>
  const title = String(r.title ?? "")
  const from = SOURCE_LABEL[String(r.source)] ?? "Tracking link"
  switch (kind) {
    case "earning":
      return { title, detail: `Approved, ${from.toLowerCase()}`, facts: [["Offer", title], ["Came from", from], ["Conversion", ref(r.id)]], receipt: null }
    case "review":
      return {
        title,
        detail: `${from}, waiting for the advertiser`,
        facts: [["Offer", title], ["Came from", from], ["Conversion", ref(r.id)], ["Status", "Joins your balance once the advertiser approves it"]],
        receipt: null,
      }
    case "bonus":
      return { title, detail: `+${num(extra.pct)}% on ${String(extra.offer ?? "a conversion")}`, facts: [["Bonus", `${num(extra.pct)}% extra for your level`], ["On", String(extra.offer ?? "a conversion")], ["Conversion", ref(r.id)]], receipt: null }
    case "reversal": {
      const why = extra.reason ? String(extra.reason).slice(0, 240) : null
      const said = why ? (/^revers/i.test(why) ? why : `Reversed: ${why}`) : "Reversed by the advertiser"
      return { title, detail: said.slice(0, 100), facts: [["Offer", title], ["Reason", why ?? "The advertiser reversed this conversion"], ["Reversal", ref(r.id)]], receipt: null }
    }
    case "referral": {
      const who = title.replace(/^Referral earnings:?\s*/i, "").replace(/^from /, "From ") || "From publishers you invited"
      return { title: "Referral earnings", detail: who, facts: [["For", who], ["Credit", ref(r.id)]], receipt: null }
    }
    case "adjustment":
      return {
        title: num(r.amount) >= 0 ? "Added by OfferZoro" : "Taken off by OfferZoro",
        detail: title,
        facts: [["Note", title], ["By", String(extra.by || "OfferZoro")], ["Adjustment", ref(r.id)]],
        receipt: null,
      }
    case "payout": {
      const m = normalizeMethod(String(extra.method ?? ""))
      const raw = typeof extra.details === "string" ? extra.details : extra.details ? JSON.stringify(extra.details) : null
      const to = m ? maskDetails(m, parseDetails(m, raw)) : ""
      const label = m ? METHOD_INFO[m].label : String(extra.method || "you")
      const early = extra.kind === "withdrawal"
      const amount = Math.abs(num(r.amount))
      const fee = num(extra.fee)
      const earlyFee = num(extra.early)
      const status = String(r.status ?? "")
      const facts: [string, string][] = [["To", `${label}${to ? ` ${to}` : ""}`], ["Amount", usd(amount)]]
      if (earlyFee > 0) facts.push(["Early withdrawal fee", usd(earlyFee)])
      if (fee - earlyFee > 0.004) facts.push([`${label} fee`, usd(fee - earlyFee)])
      facts.push([status === "completed" ? "You received" : "You get", usd(Math.max(0, amount - fee))])
      if (extra.ref) facts.push(["Reference", String(extra.ref).slice(0, 60)])
      facts.push([early ? "Withdrawal" : "Payout", ref(r.id)])
      return {
        title: early ? `Withdrawal to ${label}` : `Payout to ${label}`,
        detail: [to || label, fee > 0 ? `${usd(fee)} fee` : null, extra.ref ? `ref ${String(extra.ref).slice(0, 24)}` : null].filter(Boolean).join(", "),
        facts,
        receipt: status === "completed" ? `/receipt/payout/${String(r.id).slice(1)}` : null,
      }
    }
    case "returned": {
      const why = extra.reason ? String(extra.reason).slice(0, 240) : null
      return { title: "Payout returned to your balance", detail: why ? why.slice(0, 90) : "It couldn't be sent", facts: [["Reason", why ?? "It couldn't be sent"], ["Payout", ref(r.id)]], receipt: null }
    }
  }
}

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: PAYOUT_TZ, year: "numeric", month: "2-digit", day: "2-digit" })
const TIME = new Intl.DateTimeFormat("en-US", { timeZone: PAYOUT_TZ, hour: "numeric", minute: "2-digit" })

/** The ledger lines a filter, search and period keep (applied to the full, balanced list). */
function whereSql(kinds: LedgerKind[] | null, q: string, period: LedgerPeriod): SQL {
  const local = sql`((at at time zone 'UTC') at time zone ${PAYOUT_TZ})`
  const now = sql`(now() at time zone ${PAYOUT_TZ})`
  const range =
    period === "this-month"
      ? sql`and ${local} >= date_trunc('month', ${now})`
      : period === "last-month"
        ? sql`and ${local} >= date_trunc('month', ${now}) - interval '1 month' and ${local} < date_trunc('month', ${now})`
        : period === "90d"
          ? sql`and ${local} >= ${now} - interval '90 days'`
          : period === "year"
            ? sql`and ${local} >= date_trunc('year', ${now})`
            : sql``
  return sql`where true
    ${kinds ? sql`and kind in ${sql.raw(`(${kinds.map((k) => `'${k}'`).join(",")})`)}` : sql``}
    ${q ? sql`and (title ilike ${`%${q}%`} or coalesce(extra->>'reason', '') ilike ${`%${q}%`})` : sql``}
    ${range}`
}

/**
 * One page of the ledger, with the running balance worked out over the whole
 * history, the number of lines the filter keeps, and the money in and out for
 * each month on the page. One query: the balance, the page and the month
 * totals used to be three, one after another.
 */
export async function loadLedger(
  affiliateId: number,
  opts: { filter?: LedgerFilter; q?: string; period?: LedgerPeriod; limit?: number; offset?: number } = {},
): Promise<LedgerPage> {
  await ensureOpsSchema()
  const kinds = KINDS[opts.filter ?? "all"] ?? null
  const q = (opts.q ?? "").trim().slice(0, 80)
  const period: LedgerPeriod = LEDGER_PERIODS.some((p) => p.key === opts.period) ? (opts.period as LedgerPeriod) : "all"
  const limit = Math.min(Math.max(opts.limit ?? 25, 1), 5000)
  const offset = Math.max(opts.offset ?? 0, 0)
  const where = whereSql(kinds, q, period)
  const res = await db.execute(sql`
    with ${entriesSql(affiliateId)},
    o as (
      select e.*, coalesce((select a."balance" from "affiliate" a where a."id" = ${affiliateId}), 0)::numeric
        - coalesce(sum(case when counts then amount else 0 end)
          over (order by at desc, ord asc, id desc rows between unbounded preceding and 1 preceding), 0) as balance_after
      from e
    ),
    f as (
      select o.*, to_char((at at time zone 'UTC') at time zone ${PAYOUT_TZ}, 'YYYY-MM') as month
      from o ${where}
    ),
    page as (
      select f.*, count(*) over () as total,
        coalesce(sum(amount) filter (where counts and amount > 0) over (partition by month), 0) as month_in,
        coalesce(sum(amount) filter (where counts and amount < 0) over (partition by month), 0) as month_out
      from f
      order by at desc, ord asc, id desc
      limit ${limit} offset ${offset}
    ),
    walls as (
      select distinct w."clickId" from "offerwall_click" w
      join "offerwall" ow on ow."id" = w."offerwallId" and ow."affiliateId" = ${affiliateId}
      where w."clickId" in (select click_id from page where click_id is not null)
    )
    select page.*,
      case when page.kind in ('earning', 'review') then
        case when walls."clickId" is not null then 'offerwall' when s."click_id" is not null then 'smart' else 'link' end
      end as source
    from page
    left join walls on walls."clickId" = page.click_id
    left join "smart_click" s on s."click_id" = page.click_id
    order by page.at desc, page.ord asc, page.id desc
  `)
  const list = rows(res)
  const months: LedgerPage["months"] = {}
  const entries: LedgerEntry[] = list.map((r) => {
    const d = describe(r)
    const at = toIso(r.at)
    const src = r.source == null ? null : String(r.source)
    // Money in and out for each month shown (India time), for the lines the filter keeps.
    if (r.month != null) months[String(r.month)] = { in: round(num(r.month_in)), out: round(num(r.month_out)) }
    return {
      id: String(r.id),
      at,
      day: DAY.format(new Date(at)),
      time: TIME.format(new Date(at)),
      kind: String(r.kind) as LedgerKind,
      source: src === "offerwall" || src === "smart" || src === "link" ? src : null,
      title: d.title,
      detail: d.detail,
      amount: round(num(r.amount)),
      counts: r.counts === true,
      balanceAfter: Math.round(num(r.balance_after) * 100) / 100,
      status: (r.status as string | null) ?? null,
      image: (r.image as string | null) ?? null,
      facts: d.facts,
      receipt: d.receipt,
    }
  })
  return { entries, total: Number(list[0]?.total ?? 0), months }
}

/** YYYY-MM of an ISO time, in India time (the panel's money calendar). */
export function monthKey(isoTime: string): string {
  return new Date(isoTime).toLocaleDateString("en-CA", { timeZone: PAYOUT_TZ, year: "numeric", month: "2-digit" }).slice(0, 7)
}

// ------------------------------------------------------------ breakdown --

export interface Breakdown {
  month: string
  sources: { key: "offerwall" | "link" | "smart" | "referral" | "bonus" | "adjustment"; label: string; amount: number; count: number }[]
  total: number
  reversed: number
  months: { month: string; amount: number }[]
}

/** Where this month's money came from, and the last six months' totals. */
export async function loadBreakdown(affiliateId: number): Promise<Breakdown> {
  await ensureOpsSchema()
  const local = (col: SQL) => sql`((${col}) at time zone 'UTC') at time zone ${PAYOUT_TZ}`
  const monthStart = sql`date_trunc('month', now() at time zone ${PAYOUT_TZ})`
  // The same moments in UTC, the way "createdAt" is stored, so the date
  // condition can use the (publisher, date) index instead of converting every row.
  const utc = (localTime: SQL) => sql`((${localTime}) at time zone ${PAYOUT_TZ}) at time zone 'UTC'`
  const monthStartUtc = utc(monthStart)
  const [src, rev, hist] = await Promise.all([
    db.execute(sql`
      select src, sum(amount) as amount, count(*)::int as n from (
        select case
            when exists (
              select 1 from "offerwall_click" w join "offerwall" f on f."id" = w."offerwallId"
              where w."clickId" = c."clickId" and f."affiliateId" = ${affiliateId}
            ) then 'offerwall'
            when s."click_id" is not null then 'smart'
            else 'link' end as src,
          c."payout"::numeric - coalesce(b."amount", 0)::numeric as amount
        from "conversion" c
        left join "conversion_bonus" b on b."conversion_id" = c."id"
        left join "smart_click" s on s."click_id" = c."clickId"
        where c."affiliateId" = ${affiliateId} and c."status" = 'approved' and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
          and c."createdAt" >= ${monthStartUtc}
        union all
        select 'bonus', b."amount"::numeric from "conversion_bonus" b join "conversion" c on c."id" = b."conversion_id"
        where c."affiliateId" = ${affiliateId} and c."status" = 'approved' and c."createdAt" >= ${monthStartUtc}
        union all
        select case when x."created_by_name" = 'Referral program' then 'referral' else 'adjustment' end, x."amount"::numeric
        from "balance_adjustment" x where x."affiliate_id" = ${affiliateId} and x."amount" > 0 and (x."created_at" at time zone ${PAYOUT_TZ}) >= ${monthStart}
      ) t group by src
    `),
    db.execute(sql`
      select coalesce(sum(amount), 0) as amount from (
        select "amount"::numeric as amount from "chargeback"
        where "affiliateId" = ${affiliateId} and "status" = 'approved' and "createdAt" >= ${monthStartUtc}
        union all
        select -x."amount"::numeric from "balance_adjustment" x
        where x."affiliate_id" = ${affiliateId} and x."amount" < 0 and (x."created_at" at time zone ${PAYOUT_TZ}) >= ${monthStart}
      ) t
    `),
    db.execute(sql`
      select m, sum(amount) as amount from (
        select to_char(${local(sql`c."createdAt"`)}, 'YYYY-MM') as m, c."payout"::numeric as amount
        from "conversion" c
        where c."affiliateId" = ${affiliateId} and c."status" = 'approved' and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
          and c."createdAt" >= ${utc(sql`${monthStart} - interval '5 months'`)}
        union all
        select to_char(x."created_at" at time zone ${PAYOUT_TZ}, 'YYYY-MM'), x."amount"::numeric
        from "balance_adjustment" x
        where x."affiliate_id" = ${affiliateId} and x."amount" > 0 and (x."created_at" at time zone ${PAYOUT_TZ}) >= ${monthStart} - interval '5 months'
      ) t group by m order by m
    `),
  ])
  const LABEL = { offerwall: "Offerwall", link: "Tracking links", smart: "Smart link", referral: "Referrals", bonus: "Level bonus", adjustment: "Adjustments" } as const
  const sources = rows(src)
    .map((r) => ({ key: String(r.src) as Breakdown["sources"][number]["key"], label: LABEL[String(r.src) as keyof typeof LABEL] ?? String(r.src), amount: round(num(r.amount)), count: Number(r.n) }))
    .filter((s) => s.amount !== 0)
    .sort((a, b) => b.amount - a.amount)
  const now = new Date()
  const thisMonth = now.toLocaleDateString("en-CA", { timeZone: PAYOUT_TZ, year: "numeric", month: "2-digit" }).slice(0, 7)
  // Six month slots, empty months included, so the bars line up.
  const byMonth = new Map(rows(hist).map((r) => [String(r.m), round(num(r.amount))]))
  const months: Breakdown["months"] = []
  const [y, mo] = thisMonth.split("-").map(Number)
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, mo - 1 - i, 1))
    const k = d.toISOString().slice(0, 7)
    months.push({ month: k, amount: byMonth.get(k) ?? 0 })
  }
  return {
    month: thisMonth,
    sources,
    total: round(sources.reduce((t, s) => t + Math.max(0, s.amount), 0)),
    reversed: round(num(rows(rev)[0]?.amount)),
    months,
  }
}
