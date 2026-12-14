import { queueRewardFor } from "@/lib/postback/reward"
import { sql, type SQL } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { logAudit, type AuditActor } from "@/lib/ops/audit"
import { clearLevelCache } from "@/lib/programs/levels"

/**
 * Reversals by the admin, in bulk: pick conversions by offer, publisher,
 * network, country, sub ID, IP, date or click-to-conversion time, preview
 * them, reverse them with one reason, and undo the whole batch if needed.
 *
 * Money follows the single-conversion rules:
 *  - approved → "chargeback": its payout comes off the publisher's balance
 *    (a chargeback row records it, so the ledger stays right);
 *  - pending  → "rejected": it leaves the pending balance.
 * Level bonuses are part of the payout, so they go too; referral earnings on
 * them are taken back by the next referral run.
 */

export const TZ = "Asia/Kolkata"
export const MAX_BATCH = 5000

export interface ReversalFilters {
  /** yyyy-mm-dd, India time, inclusive. */
  from?: string
  to?: string
  offerIds?: number[]
  affiliateIds?: number[]
  /** Offer source: "adbreak", "torox", … or "direct" for your own offers. */
  networks?: string[]
  countries?: string[]
  /** The publisher's sub ID 1. */
  subIds?: string[]
  /** The visitor's IP at click time. */
  ips?: string[]
  /** Which conversions to take: approved (paid) and/or pending. */
  statuses?: ("approved" | "pending")[]
  /** Only conversions that came less than this many seconds after the click. */
  maxSeconds?: number
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
const ints = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 200) : [])
const texts = (v: unknown, max = 200, lower = false) =>
  Array.isArray(v)
    ? [...new Set(v.map((x) => String(x ?? "").trim()).filter(Boolean).map((x) => (lower ? x.toLowerCase() : x).slice(0, 120)))].slice(0, max)
    : []

/** Cleans filters from the browser. */
export function cleanFilters(raw: unknown): ReversalFilters {
  const f = (raw ?? {}) as Record<string, unknown>
  const statuses = texts(f.statuses).filter((s): s is "approved" | "pending" => s === "approved" || s === "pending")
  const maxSeconds = Number(f.maxSeconds)
  return {
    from: day(f.from),
    to: day(f.to),
    offerIds: ints(f.offerIds),
    affiliateIds: ints(f.affiliateIds),
    networks: texts(f.networks, 20, true),
    countries: texts(f.countries, 250).map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)),
    subIds: texts(f.subIds),
    ips: texts(f.ips, 500, true),
    statuses: statuses.length ? statuses : ["approved", "pending"],
    maxSeconds: Number.isFinite(maxSeconds) && maxSeconds > 0 ? Math.min(Math.round(maxSeconds), 7 * 86400) : undefined,
  }
}

/** Has at least one filter besides dates and statuses (so nobody reverses everything by mistake). */
export function isNarrow(f: ReversalFilters) {
  return !!(f.offerIds?.length || f.affiliateIds?.length || f.networks?.length || f.countries?.length || f.subIds?.length || f.ips?.length || f.maxSeconds)
}

/**
 * Every real conversion with what reversals are grouped and filtered by.
 * `network` is the offer's source ("direct" for your own offers); IP,
 * country and sub ID come from the click (tracking link or offerwall).
 */
export function baseCte(windowFrom?: string, windowTo?: string): SQL {
  return sql`
    base as (
      select c.id, c."affiliateId" as affiliate_id, c."offerId" as offer_id, c.status,
        coalesce(c.payout::numeric, 0) as payout, coalesce(c.revenue::numeric, c.payout::numeric, 0) as revenue,
        c."createdAt" as created_at,
        (c."createdAt" at time zone 'UTC' at time zone ${TZ})::date as day,
        coalesce(nullif(lower(o."externalSource"), ''), 'direct') as network,
        upper(coalesce(nullif(k.country, ''), nullif(w.country, ''), nullif(c.country, ''), '??')) as country,
        coalesce(nullif(k."subId1", ''), nullif(w."subId1", ''), nullif(c.sub1, '')) as sub_id,
        lower(coalesce(nullif(k."ipAddress", ''), nullif(w."ipAddress", ''))) as ip,
        extract(epoch from (c."createdAt" - coalesce(k."createdAt", w."createdAt"))) as secs
      from conversion c
      left join offer o on o.id = c."offerId"
      left join click k on k."clickId" = c."clickId"
      left join offerwall_click w on w."clickId" = c."clickId" and k.id is null
      where coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
        ${windowFrom ? sql`and (c."createdAt" at time zone 'UTC' at time zone ${TZ})::date >= ${windowFrom}::date` : sql``}
        ${windowTo ? sql`and (c."createdAt" at time zone 'UTC' at time zone ${TZ})::date <= ${windowTo}::date` : sql``}
    )`
}

function where(f: ReversalFilters): SQL {
  const parts: SQL[] = [sql`b.status in ${f.statuses?.length ? f.statuses : ["approved", "pending"]}`]
  if (f.offerIds?.length) parts.push(sql`b.offer_id = any(${sql.param(f.offerIds)}::int[])`)
  if (f.affiliateIds?.length) parts.push(sql`b.affiliate_id = any(${sql.param(f.affiliateIds)}::int[])`)
  if (f.networks?.length) parts.push(sql`b.network = any(${sql.param(f.networks)}::text[])`)
  if (f.countries?.length) parts.push(sql`b.country = any(${sql.param(f.countries)}::text[])`)
  if (f.subIds?.length) parts.push(sql`b.sub_id = any(${sql.param(f.subIds)}::text[])`)
  if (f.ips?.length) parts.push(sql`b.ip = any(${sql.param(f.ips)}::text[])`)
  if (f.maxSeconds) parts.push(sql`b.secs >= 0 and b.secs < ${f.maxSeconds}`)
  return sql.join(parts, sql` and `)
}

export interface ReversalPreview {
  count: number
  approved: number
  pending: number
  amount: number
  revenue: number
  tooMany: boolean
  publishers: { id: number; name: string; count: number; amount: number }[]
  offers: { id: number; name: string; count: number; amount: number }[]
  sample: { id: number; date: string; publisher: string; offer: string; status: string; payout: number; country: string; subId: string | null; ip: string | null; secs: number | null }[]
}

/** What a bulk reversal would take back, before doing it. */
export async function previewReversal(f: ReversalFilters): Promise<ReversalPreview> {
  await ensureOpsSchema()
  const cte = baseCte(f.from, f.to)
  const w = where(f)
  const [tot, pubs, offers, sample] = await Promise.all([
    db.execute(sql`with ${cte} select count(*)::int as n, count(*) filter (where b.status = 'approved')::int as approved,
      count(*) filter (where b.status = 'pending')::int as pending, coalesce(sum(b.payout), 0) as amount, coalesce(sum(b.revenue), 0) as revenue from base b where ${w}`),
    db.execute(sql`with ${cte} select b.affiliate_id as id, coalesce(a.name, 'Publisher #' || b.affiliate_id) as name, count(*)::int as n, coalesce(sum(b.payout), 0) as amount
      from base b left join affiliate a on a.id = b.affiliate_id where ${w} group by 1, 2 order by amount desc limit 8`),
    db.execute(sql`with ${cte} select b.offer_id as id, coalesce(o.name, 'Offer #' || b.offer_id) as name, count(*)::int as n, coalesce(sum(b.payout), 0) as amount
      from base b left join offer o on o.id = b.offer_id where ${w} group by 1, 2 order by amount desc limit 8`),
    db.execute(sql`with ${cte} select b.id, b.created_at, coalesce(a.name, 'Publisher #' || b.affiliate_id) as publisher, coalesce(o.name, 'Offer #' || b.offer_id) as offer,
      b.status, b.payout, b.country, b.sub_id, b.ip, b.secs
      from base b left join affiliate a on a.id = b.affiliate_id left join offer o on o.id = b.offer_id where ${w} order by b.created_at desc limit 25`),
  ])
  const t = rowsOf(tot)[0] ?? {}
  const count = n(t.n)
  return {
    count,
    approved: n(t.approved),
    pending: n(t.pending),
    amount: Math.round(n(t.amount) * 100) / 100,
    revenue: Math.round(n(t.revenue) * 100) / 100,
    tooMany: count > MAX_BATCH,
    publishers: rowsOf(pubs).map((r) => ({ id: n(r.id), name: String(r.name), count: n(r.n), amount: Math.round(n(r.amount) * 100) / 100 })),
    offers: rowsOf(offers).map((r) => ({ id: n(r.id), name: String(r.name), count: n(r.n), amount: Math.round(n(r.amount) * 100) / 100 })),
    sample: rowsOf(sample).map((r) => ({
      id: n(r.id),
      date: new Date(String(r.created_at)).toISOString(),
      publisher: String(r.publisher),
      offer: String(r.offer),
      status: String(r.status),
      payout: n(r.payout),
      country: String(r.country ?? "??"),
      subId: (r.sub_id as string | null) ?? null,
      ip: (r.ip as string | null) ?? null,
      secs: r.secs == null ? null : Math.round(n(r.secs)),
    })),
  }
}

export interface BatchResult {
  batchId: number
  count: number
  amount: number
}

/**
 * Reverse every matching conversion in one transaction and record the batch.
 * `source` is "admin" or "rule"; `reason` is shown to the publisher.
 */
export async function runReversal(f: ReversalFilters, reason: string, actor: AuditActor | null, source: "admin" | "rule" = "admin"): Promise<BatchResult> {
  await ensureOpsSchema()
  const why = reason.trim().slice(0, 300)
  if (why.length < 3) throw new Error("Give a reason (publishers see it)")
  const ids = rowsOf(await db.execute(sql`with ${baseCte(f.from, f.to)} select b.id from base b where ${where(f)} order by b.id limit ${MAX_BATCH + 1}`)).map((r) => n(r.id))
  if (ids.length > MAX_BATCH) throw new Error(`That is more than ${MAX_BATCH.toLocaleString("en-US")} conversions. Narrow the filters.`)
  if (!ids.length) throw new Error("No conversions match these filters")

  const result = await db.transaction(async (tx) => {
    const batch = rowsOf(
      await tx.execute(sql`insert into "reversal_batch" ("created_by", "created_by_name", "source", "reason", "filters")
        values (${actor?.userId ?? null}, ${actor?.name ?? "System"}, ${source}, ${why}, ${JSON.stringify(f)}::jsonb) returning "id"`),
    )[0]
    const batchId = n(batch.id)
    const idArr = sql.param(ids)

    // Approved → reversed, with a chargeback row each (the ledger counts those).
    const approved = rowsOf(
      await tx.execute(sql`
        with done as (
          update conversion set status = 'chargeback', "updatedAt" = now()
          where id = any(${idArr}::int[]) and status = 'approved'
          returning id, "userId", "affiliateId", "offerId", coalesce(payout::numeric, 0) as payout
        ), cb as (
          insert into chargeback ("userId", "conversionId", "affiliateId", "offerId", amount, reason, status, "processedAt")
          select "userId", id, "affiliateId", "offerId", payout, ${`Reversed by admin: ${why}`.slice(0, 500)}, 'approved', now() from done
          returning id, "conversionId"
        )
        select d.id, d."affiliateId" as aff, d.payout, cb.id as cb_id from done d join cb on cb."conversionId" = d.id
      `),
    )
    // Pending → rejected.
    const pending = rowsOf(
      await tx.execute(sql`
        update conversion set status = 'rejected', "updatedAt" = now()
        where id = any(${idArr}::int[]) and status = 'pending'
        returning id, "affiliateId" as aff, coalesce(payout::numeric, 0) as payout, "clickId"
      `),
    )

    const perAff = new Map<number, { bal: number; pend: number; count: number }>()
    for (const r of approved) {
      const a = perAff.get(n(r.aff)) ?? { bal: 0, pend: 0, count: 0 }
      a.bal += n(r.payout)
      a.count++
      perAff.set(n(r.aff), a)
    }
    for (const r of pending) {
      const a = perAff.get(n(r.aff)) ?? { bal: 0, pend: 0, count: 0 }
      a.pend += n(r.payout)
      a.count++
      perAff.set(n(r.aff), a)
    }
    for (const [aff, a] of perAff) {
      await tx.execute(sql`
        update affiliate set
          balance = coalesce(balance, 0) - ${a.bal},
          "pendingBalance" = greatest(coalesce("pendingBalance", 0) - ${a.pend}, 0),
          "totalEarnings" = greatest(coalesce("totalEarnings", 0) - ${a.bal + a.pend}, 0),
          "totalConversions" = greatest("totalConversions" - ${a.count}, 0),
          "updatedAt" = now()
        where id = ${aff}
      `)
    }
    if (pending.length) {
      await tx.execute(sql`update offerwall_click set status = 'rejected' where "clickId" = any(${sql.param(pending.map((r) => String(r.clickId)))}::text[])`)
    }
    // Offerwall clicks of reversed approved conversions (unless another step of the same click still counts).
    if (approved.length) {
      await tx.execute(sql`
        update offerwall_click w set status = 'rejected'
        where w."clickId" in (select "clickId" from conversion where id = any(${sql.param(approved.map((r) => n(r.id)))}::int[]))
          and not exists (select 1 from conversion c where c."clickId" = w."clickId" and c.status in ('approved', 'pending'))
      `)
    }

    const items = [
      ...approved.map((r) => ({ id: n(r.id), prev: "approved", amount: n(r.payout), cb: n(r.cb_id) })),
      ...pending.map((r) => ({ id: n(r.id), prev: "pending", amount: n(r.payout), cb: null as number | null })),
    ]
    if (items.length) {
      await tx.execute(sql`
        insert into "reversal_batch_item" ("batch_id", "conversion_id", "prev_status", "amount", "chargeback_id")
        select ${batchId}, x.id, x.prev, x.amount, x.cb
        from unnest(${sql.param(items.map((i) => i.id))}::int[], ${sql.param(items.map((i) => i.prev))}::text[],
                    ${sql.param(items.map((i) => i.amount))}::numeric[], ${sql.param(items.map((i) => i.cb))}::int[]) as x(id, prev, amount, cb)
      `)
      await tx.execute(sql`
        insert into "reversal_note" ("conversion_id", "reason", "source", "batch_id")
        select x, ${why}, ${source}, ${batchId} from unnest(${sql.param(items.map((i) => i.id))}::int[]) as x
        on conflict ("conversion_id") do update set "reason" = excluded."reason", "source" = excluded."source", "batch_id" = excluded."batch_id", "created_at" = now()
      `)
    }
    const amount = items.reduce((s, i) => s + i.amount, 0)
    await tx.execute(sql`
      update "reversal_batch" set "conversions" = ${items.length}, "amount" = ${amount},
        "revenue" = (select coalesce(sum(coalesce(revenue::numeric, payout::numeric, 0)), 0) from conversion where id = any(${sql.param(items.map((i) => i.id))}::int[]))
      where id = ${batchId}
    `)
    return { batchId, count: items.length, amount: Math.round(amount * 100) / 100, publishers: perAff.size, approvedIds: approved.map((r) => n(r.id)) }
  })

  // Users on offerwalls who were credited for these get the reward taken back.
  await queueRewardFor(result.approvedIds, "rejected")

  clearLevelCache()
  await logAudit(
    actor,
    source === "rule" ? "reversal.rule" : "reversal.bulk",
    `Reversed ${result.count} conversion${result.count === 1 ? "" : "s"} from ${result.publishers} publisher${result.publishers === 1 ? "" : "s"} ($${result.amount.toFixed(2)}): ${why}`,
    { type: "reversal_batch", id: result.batchId },
    { filters: f },
  )
  return { batchId: result.batchId, count: result.count, amount: result.amount }
}

/** Put a batch back: every conversion still in the state the batch left it returns to approved/pending. */
export async function undoReversal(batchId: number, actor: AuditActor): Promise<{ count: number; amount: number }> {
  await ensureOpsSchema()
  const res = await db.transaction(async (tx) => {
    const b = rowsOf(await tx.execute(sql`select status from "reversal_batch" where id = ${batchId} for update`))[0]
    if (!b) throw new Error("Batch not found")
    if (b.status !== "done") throw new Error("This batch was already undone")
    const back = rowsOf(
      await tx.execute(sql`
        update conversion c set status = i.prev_status, "updatedAt" = now()
        from "reversal_batch_item" i
        where i.batch_id = ${batchId} and c.id = i.conversion_id
          and c.status = case i.prev_status when 'approved' then 'chargeback' else 'rejected' end
        returning c.id, c."affiliateId" as aff, i.prev_status as prev, i.amount, i.chargeback_id, c."clickId"
      `),
    )
    const cbIds = back.map((r) => (r.chargeback_id == null ? null : n(r.chargeback_id))).filter((x): x is number => !!x)
    if (cbIds.length) await tx.execute(sql`delete from chargeback where id = any(${sql.param(cbIds)}::int[])`)
    const perAff = new Map<number, { bal: number; pend: number; count: number }>()
    for (const r of back) {
      const a = perAff.get(n(r.aff)) ?? { bal: 0, pend: 0, count: 0 }
      if (r.prev === "approved") a.bal += n(r.amount)
      else a.pend += n(r.amount)
      a.count++
      perAff.set(n(r.aff), a)
    }
    for (const [aff, a] of perAff) {
      await tx.execute(sql`
        update affiliate set balance = coalesce(balance, 0) + ${a.bal}, "pendingBalance" = coalesce("pendingBalance", 0) + ${a.pend},
          "totalEarnings" = coalesce("totalEarnings", 0) + ${a.bal + a.pend}, "totalConversions" = "totalConversions" + ${a.count}, "updatedAt" = now()
        where id = ${aff}
      `)
    }
    const pendClicks = back.filter((r) => r.prev === "pending").map((r) => String(r.clickId))
    if (pendClicks.length) await tx.execute(sql`update offerwall_click set status = 'converted' where "clickId" = any(${sql.param(pendClicks)}::text[]) and status = 'rejected'`)
    await tx.execute(sql`delete from "reversal_note" where batch_id = ${batchId} and conversion_id = any(${sql.param(back.map((r) => n(r.id)))}::int[])`)
    await tx.execute(sql`update "reversal_batch" set status = 'undone', undone_at = now(), undone_by_name = ${actor.name} where id = ${batchId}`)
    return { count: back.length, amount: Math.round(back.reduce((s, r) => s + n(r.amount), 0) * 100) / 100 }
  })
  clearLevelCache()
  await logAudit(actor, "reversal.undo", `Undid reversal batch #${batchId}: ${res.count} conversion${res.count === 1 ? "" : "s"} back ($${res.amount.toFixed(2)})`, {
    type: "reversal_batch",
    id: batchId,
  })
  return res
}

export interface BatchRow {
  id: number
  at: string
  by: string
  source: string
  reason: string
  conversions: number
  amount: number
  revenue: number
  status: string
  undoneAt: string | null
  undoneBy: string | null
  filters: ReversalFilters
}

export async function listBatches(limit = 50): Promise<BatchRow[]> {
  await ensureOpsSchema()
  return rowsOf(await db.execute(sql`select * from "reversal_batch" order by id desc limit ${limit}`)).map((r) => ({
    id: n(r.id),
    at: new Date(String(r.created_at)).toISOString(),
    by: String(r.created_by_name ?? "System"),
    source: String(r.source),
    reason: String(r.reason),
    conversions: n(r.conversions),
    amount: n(r.amount),
    revenue: n(r.revenue),
    status: String(r.status),
    undoneAt: r.undone_at ? new Date(String(r.undone_at)).toISOString() : null,
    undoneBy: (r.undone_by_name as string | null) ?? null,
    filters: (r.filters ?? {}) as ReversalFilters,
  }))
}
