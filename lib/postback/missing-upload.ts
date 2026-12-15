// Missing postbacks: an admin uploads a network's conversion report (Excel or
// CSV) and OfferZoro
//   - credits the conversions whose postback never arrived,
//   - sends again the publisher and offerwall reward postbacks that never
//     went through for conversions it already has,
//   - approves pending ones the report confirms (when the admin says so),
//   - reverses the ones the report marks as reversed (only when asked).
//
// Every row is first matched to its exact click: our click ID (networks show
// it as Sub ID, User ID or Click ID), or an offerwall user's click on that
// offer. Nothing is credited on a guess. New conversions go through the same
// code as a live network postback (payout rules, level bonus, blocks, reward
// points, postback queue), so an upload credits exactly what the postback
// would have.

import { and, desc, eq, inArray, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliate, click, conversion, offer, offerwall, offerwallClick } from "@/lib/db/schema"
import { processPostback, type PostbackContext } from "@/lib/postback/inbound"
import { deliverSoon, ensureOutboundTable, queuePostback } from "@/lib/postback/outbound"
import { rewardPayloadFor } from "@/lib/postback/reward"
import { writePostbackLog } from "@/lib/postback/log"
import { findEvent, offerEvents } from "@/lib/payout-rules"
import { ensureConversionColumns } from "@/lib/db/ensure-schema"
import { looksLikeClickId } from "@/lib/tracking"
import { normalizeAmount, parseMoney, text } from "@/lib/postback/upload-money"

export const MAX_UPLOAD_ROWS = 5000
/** Rows per server call, so a big file never runs into a time limit. */
export const UPLOAD_CHUNK = 40

export interface UploadOptions {
  /** Only clicks on this network's offers (offer.externalSource), or any. */
  network: string | null
  /** Only clicks from this offerwall, or every offerwall and link. */
  offerwallId: number | null
  /** Approve (and send postbacks) now, or leave new conversions pending. */
  approve: boolean
  /** Reverse conversions the file marks as reversed or rejected. */
  reverse: boolean
  /** US dollars per unit of each other currency in the file, e.g. { EUR: 1.17 }. */
  rates?: Record<string, number>
}

/** One row of the file, by the columns the admin mapped. */
export interface UploadRow {
  line: number
  click?: string | null
  user?: string | null
  offer?: string | null
  payout?: string | null
  txid?: string | null
  status?: string | null
  event?: string | null
  /** Currency of the payout when it has its own column (e.g. Affise "currency"). */
  currency?: string | null
  /** The network's comment on the row (e.g. "Cap is reached"). */
  note?: string | null
}

export type RowState =
  | "credit"
  | "approve"
  | "resend"
  | "reverse"
  | "pending"
  | "delivered"
  | "rejected-before"
  | "reverse-skipped"
  | "nothing-to-reverse"
  | "network-pending"
  | "blocked"
  | "not-found"
  | "wrong-wall"
  | "wrong-network"
  | "offer-mismatch"
  | "invalid"
  | "ambiguous"
  | "repeat"
  | "error"

export interface RowResult {
  line: number
  state: RowState
  /** Set after applying: the action was carried out. */
  done?: boolean
  message: string
  clickId: string | null
  conversionId: number | null
  publisher: string | null
  wall: string | null
  endUser: string | null
  offer: string | null
  /** Publisher payout (after margin and level bonus). */
  payout: number | null
  /** What the network pays OfferZoro (your earnings), in US dollars. */
  revenue: number | null
  /** The amount as the file wrote it, when it wasn't in US dollars ("10 EUR"). */
  original: string | null
  /** The network's comment on the row. */
  note: string | null
  /** Points the offerwall user gets. */
  points: number | null
  /** Rows with the same key in one file are the same conversion. */
  key: string | null
}

// ---------------------------------------------------------------- values --

const REVERSED = /^(rejected?|declined?|reversed?|reversal|charge[_ -]?back|charged[_ -]?back|cancel+ed|cancel|fraud|refund(ed)?|void(ed)?|invalid|deleted?|-1)$/i
/** Affise (Traffic Icon, CloudTraffic) numbers: 1 approved, 2 pending, 3 declined, 5 approved on hold. */
const AFFISE_DECLINED = /^3$/
/** Not decided at the network yet: nothing to credit until it is. */
const NETWORK_PENDING = /^(2|pending|in[_ -]?progress|waiting|processing|on[_ -]?review|under[_ -]?review|not[_ -]?confirmed)$/i

function statusKind(status: string | null): "credit" | "reverse" | "pending" {
  if (!status) return "credit"
  const t = status.trim()
  if (REVERSED.test(t) || AFFISE_DECLINED.test(t)) return "reverse"
  if (NETWORK_PENDING.test(t)) return "pending"
  return "credit"
}

// ---------------------------------------------------------------- matching --

type OfferRow = typeof offer.$inferSelect

interface Resolved {
  kind: "link" | "wall"
  clickId: string
  offerId: number
  wallId: number | null
}

interface Lookup {
  links: Map<string, { offerId: number; affiliateId: number }>
  walls: Map<string, { offerId: number; wallId: number }>
}

async function lookupClicks(values: string[]): Promise<Lookup> {
  const ids = [...new Set(values.filter((v) => looksLikeClickId(v)))]
  if (!ids.length) return { links: new Map(), walls: new Map() }
  const [links, walls] = await Promise.all([
    db.select({ clickId: click.clickId, offerId: click.offerId, affiliateId: click.affiliateId }).from(click).where(inArray(click.clickId, ids)),
    db
      .select({ clickId: offerwallClick.clickId, offerId: offerwallClick.offerId, wallId: offerwallClick.offerwallId })
      .from(offerwallClick)
      .where(inArray(offerwallClick.clickId, ids)),
  ])
  return {
    links: new Map(links.map((r) => [r.clickId, { offerId: r.offerId, affiliateId: r.affiliateId }])),
    walls: new Map(walls.map((r) => [r.clickId, { offerId: r.offerId, wallId: r.wallId }])),
  }
}

/**
 * An offerwall user's click on an offer. Their click that already converted
 * comes first: a report row for an offer they completed is that conversion
 * (or its next milestone), never a second credit on another click.
 *
 * User IDs belong to each publisher's app, so the same ID can exist on two
 * offerwalls. Then the row is ambiguous and nothing is picked.
 */
async function wallClickForUser(
  user: string,
  offerRef: string,
  filters: { network: string | null; offerwallId: number | null },
): Promise<{ found: Resolved | null; walls: number }> {
  const conds = [
    eq(offerwallClick.externalUserId, user),
    or(eq(offer.externalId, offerRef), sql`${offer.id}::text = ${offerRef}`, sql`lower(trim(${offer.name})) = lower(${offerRef})`),
  ]
  if (filters.network) conds.push(eq(offer.externalSource, filters.network))
  if (filters.offerwallId) conds.push(eq(offerwallClick.offerwallId, filters.offerwallId))
  const rows = await db
    .select({ clickId: offerwallClick.clickId, offerId: offerwallClick.offerId, wallId: offerwallClick.offerwallId })
    .from(offerwallClick)
    .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
    .where(and(...conds))
    .orderBy(sql`(${offerwallClick.status} in ('converted', 'approved')) desc`, desc(offerwallClick.createdAt))
    .limit(25)
  const walls = new Set(rows.map((r) => r.wallId)).size
  const row = rows[0]
  return { found: row && walls === 1 ? { kind: "wall", clickId: row.clickId, offerId: row.offerId, wallId: row.wallId } : null, walls }
}

function resolveFrom(lookup: Lookup, value: string | null): Resolved | null {
  if (!value) return null
  const w = lookup.walls.get(value)
  if (w) return { kind: "wall", clickId: value, offerId: w.offerId, wallId: w.wallId }
  const l = lookup.links.get(value)
  if (l) return { kind: "link", clickId: value, offerId: l.offerId, wallId: null }
  return null
}

// ---------------------------------------------------------------- existing --

interface Existing {
  id: number
  status: string
  payout: number
  revenue: number
  points: number | null
  pubExpected: boolean
  rewardExpected: boolean
  pubJob: { status: string; attempts: number; http: number | null } | null
  rewardJob: { status: string; attempts: number; http: number | null } | null
}

async function existingDetails(ids: number[]): Promise<Map<number, Existing>> {
  const out = new Map<number, Existing>()
  if (!ids.length) return out
  await ensureOutboundTable()
  const list = sql.join([...new Set(ids)].map((id) => sql`${id}`), sql`, `)
  const r = await db.execute(sql`
    select c."id", c."status", c."payout", c."revenue", c."userReward",
      coalesce(trim(a."postbackUrl"), '') <> '' as "pubExpected",
      (ow."id" is not null and coalesce(trim(ow."postbackUrl"), '') <> '') as "rewardExpected",
      pj."status" as "pubStatus", pj."attempts" as "pubAttempts", pj."last_http_status" as "pubHttp",
      rj."status" as "rewardStatus", rj."attempts" as "rewardAttempts", rj."last_http_status" as "rewardHttp"
    from "conversion" c
    left join "affiliate" a on a."id" = c."affiliateId"
    left join "offerwall_click" w on w."clickId" = c."clickId"
    left join "offerwall" ow on ow."id" = w."offerwallId"
    left join "outbound_postback" pj on pj."conversion_id" = c."id" and pj."kind" = 'publisher' and pj."event" = 'approved'
    left join "outbound_postback" rj on rj."conversion_id" = c."id" and rj."kind" = 'reward' and rj."event" = 'confirmed'
    where c."id" in (${list})
  `)
  for (const row of r.rows as Record<string, unknown>[]) {
    const job = (status: unknown, attempts: unknown, http: unknown) =>
      status ? { status: String(status), attempts: Number(attempts ?? 0), http: http === null || http === undefined ? null : Number(http) } : null
    out.set(Number(row.id), {
      id: Number(row.id),
      status: String(row.status),
      payout: Number(row.payout ?? 0) || 0,
      revenue: Number(row.revenue ?? 0) || 0,
      points: row.userReward === null || row.userReward === undefined ? null : Math.round(Number(row.userReward) || 0),
      pubExpected: row.pubExpected === true,
      rewardExpected: row.rewardExpected === true,
      pubJob: job(row.pubStatus, row.pubAttempts, row.pubHttp),
      rewardJob: job(row.rewardStatus, row.rewardAttempts, row.rewardHttp),
    })
  }
  return out
}

const DELIVERED = new Set(["sent", "sending"])

function jobProblem(job: Existing["pubJob"]): string | null {
  if (!job) return "was never sent"
  if (DELIVERED.has(job.status)) return null
  if (job.status === "failed") return `failed after ${job.attempts} ${job.attempts === 1 ? "try" : "tries"}${job.http ? ` (HTTP ${job.http})` : ""}`
  if (job.status === "retry") return `is still retrying${job.http ? ` (last answer HTTP ${job.http})` : ""}`
  if (job.status === "skipped") return "was skipped"
  return "is waiting to be sent"
}

/** What an approved conversion still owes: the postbacks not yet delivered. */
function owed(e: Existing): string[] {
  const out: string[] = []
  const pub = e.pubExpected ? jobProblem(e.pubJob) : null
  const reward = e.rewardExpected ? jobProblem(e.rewardJob) : null
  if (pub) out.push(`publisher postback ${pub}`)
  if (reward) out.push(`offerwall reward postback ${reward}`)
  return out
}

// ---------------------------------------------------------------- one chunk --

interface Prepared {
  row: UploadRow
  result: RowResult
  /** The postback built for this row, when it needs one (credit / reverse). */
  params?: URLSearchParams
  existing?: Existing
  /** The file says the network hasn't decided yet. */
  networkPending?: boolean
}

function blank(row: UploadRow, state: RowState, message: string, extra: Partial<RowResult> = {}): RowResult {
  return {
    line: row.line,
    state,
    message,
    clickId: null,
    conversionId: null,
    publisher: null,
    wall: null,
    endUser: text(row.user),
    offer: text(row.offer),
    payout: null,
    revenue: null,
    original: null,
    note: text(row.note, 200),
    points: null,
    key: null,
    ...extra,
  }
}

/** The amount in US dollars, or why it couldn't be converted. */
function dollars(row: UploadRow, opts: UploadOptions): { usd: number | null; original: string | null; missingRate: string | null; negative: boolean } {
  const m = parseMoney(row.payout, row.currency)
  if (m.amount === null) return { usd: null, original: null, missingRate: null, negative: false }
  const negative = m.amount < 0
  const amount = Math.abs(m.amount)
  if (m.currency === "USD") return { usd: amount, original: null, missingRate: null, negative }
  const original = `${amount.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${m.currency}`
  const rate = opts.rates?.[m.currency]
  if (!rate || !Number.isFinite(rate) || rate <= 0) return { usd: null, original, missingRate: m.currency, negative }
  return { usd: Math.round(amount * rate * 10000) / 10000, original, missingRate: null, negative }
}

function postbackFor(row: UploadRow, r: Resolved, offerRow: OfferRow | undefined, opts: UploadOptions): URLSearchParams {
  const sp = new URLSearchParams()
  sp.set("click_id", r.clickId)
  const money = dollars(row, opts)
  // What the network pays OfferZoro. The publisher's payout is worked out
  // from it by the usual rules (never above the listed payout, minus margin).
  if (money.usd !== null) sp.set("payout", String(money.usd))
  const txid = text(row.txid)
  if (txid) sp.set("txid", txid)
  const offerRef = offerRow?.externalId || text(row.offer)
  if (offerRef) sp.set("offer_id", offerRef)
  const status = text(row.status, 40)
  // A reversal, or a negative amount with no status: a chargeback line.
  if (statusKind(status) === "reverse" || (!status && money.negative)) sp.set("status", "reversed")
  else if (status) sp.set("status", status)
  const event = text(row.event)
  if (event) {
    // The same values the network's own postback handler sends, so an
    // upload and a late postback for one milestone are the same conversion.
    const ev = findEvent(offerRow, event, event)
    sp.set("event_id", ev?.id !== undefined && ev?.id !== null ? String(ev.id) : event)
    sp.set("event_name", ev?.action || event)
    if (offerEvents(offerRow).length > 1) sp.set("is_multi", "1")
  }
  return sp
}

/**
 * Reports often carry a different ID than the postback did (Affise exports
 * the conversion's actionId; its postback sends the transaction ID). When
 * the click already has a conversion for this step, the row is that
 * conversion: its ID is used, so nothing is ever credited twice.
 */
async function alignWithExisting(sp: URLSearchParams, clickId: string): Promise<void> {
  const rows = await db
    .select({ id: conversion.id, txid: conversion.transactionId })
    .from(conversion)
    .where(eq(conversion.clickId, clickId))
    .orderBy(desc(conversion.id))
    .limit(50)
  if (!rows.length) return
  const ev = sp.get("event_id")
  const multi = sp.has("is_multi") && !!ev
  if (multi) {
    const hit = rows.find((r) => (r.txid ?? "").endsWith(`:${ev}`))
    if (!hit) return
    const raw = hit.txid!.slice(0, -(ev!.length + 1))
    if (raw && raw !== "ev") sp.set("txid", raw)
    else sp.delete("txid")
    return
  }
  const fileTx = sp.get("txid")
  if (fileTx && rows.some((r) => r.txid === fileTx)) return
  const hit = rows[0]
  if (hit.txid) sp.set("txid", hit.txid)
  else sp.delete("txid")
}

function label(name: string | null | undefined, code: string | null | undefined, id: number): string {
  const n = (name ?? "").trim()
  const c = (code ?? "").trim()
  return n && c ? `${n} · ${c}` : n || c || `#${id}`
}

/**
 * Work out what each row would do. Nothing is written and nothing is sent.
 * Used for the preview and, again, right before applying.
 */
export async function planRows(rows: UploadRow[], opts: UploadOptions): Promise<Prepared[]> {
  await ensureConversionColumns()
  const lookup = await lookupClicks(rows.flatMap((r) => [text(r.click, 64), text(r.user, 64)].filter((v): v is string => !!v)))
  const ctx: PostbackContext = { source: "upload", dryRun: true, approval: opts.approve ? "auto" : "manual" }

  const resolvedRows: { row: UploadRow; r: Resolved | null; why?: RowResult }[] = []
  for (const row of rows) {
    const clickValue = text(row.click, 64)
    const user = text(row.user, 120)
    const offerRef = text(row.offer, 120)
    if (!clickValue && !(user && offerRef)) {
      resolvedRows.push({
        row,
        r: null,
        why: blank(row, "invalid", user ? "No offer ID in this row, so the user's click can't be found" : "No click ID in this row"),
      })
      continue
    }
    let r = resolveFrom(lookup, clickValue)
    let why: RowResult | undefined
    // A click column that holds end-user IDs, or a user + offer pair.
    if (!r && offerRef && (user || clickValue)) {
      const who = (user ?? clickValue)!
      const hit = await wallClickForUser(who, offerRef, opts)
      r = hit.found
      if (!r && hit.walls > 1) {
        why = blank(row, "ambiguous", `User ${who} clicked this offer on ${hit.walls} offerwalls. Choose the offerwall above.`)
      } else if (!r && (opts.network || opts.offerwallId)) {
        // Outside the chosen network or offerwall: say so instead of "no click".
        const any = await wallClickForUser(who, offerRef, { network: null, offerwallId: null })
        if (any.found) r = any.found
      }
    }
    if (!r && !why && user && user !== clickValue) r = resolveFrom(lookup, user)
    resolvedRows.push({ row, r, why })
  }

  const offerIds = [...new Set(resolvedRows.map((x) => x.r?.offerId).filter((v): v is number => !!v))]
  const wallIds = [...new Set(resolvedRows.map((x) => x.r?.wallId).filter((v): v is number => !!v))]
  const [offers, walls] = await Promise.all([
    offerIds.length ? db.select().from(offer).where(inArray(offer.id, offerIds)) : Promise.resolve([] as OfferRow[]),
    wallIds.length
      ? db
          .select({ id: offerwall.id, name: offerwall.name, affiliateId: offerwall.affiliateId })
          .from(offerwall)
          .where(inArray(offerwall.id, wallIds))
      : Promise.resolve([] as { id: number; name: string; affiliateId: number }[]),
  ])
  const offerById = new Map(offers.map((o) => [o.id, o]))
  const wallById = new Map(walls.map((w) => [w.id, w]))

  const out: Prepared[] = []
  for (const { row, r, why } of resolvedRows) {
    if (why) {
      out.push({ row, result: why })
      continue
    }
    if (!r) {
      out.push({
        row,
        result: blank(row, "not-found", text(row.click) ? `No click ${text(row.click, 64)} on OfferZoro` : "No click by this user on this offer"),
      })
      continue
    }
    const offerRow = offerById.get(r.offerId)
    const wall = r.wallId ? wallById.get(r.wallId) : undefined
    const base = { clickId: r.clickId, wall: wall?.name ?? null, offer: offerRow?.name ?? text(row.offer) }

    if (opts.offerwallId && r.wallId !== opts.offerwallId) {
      out.push({ row, result: blank(row, "wrong-wall", r.kind === "link" ? "A tracking-link click, not from the chosen offerwall" : `From ${wall?.name ?? "another offerwall"}, not the chosen one`, base) })
      continue
    }
    if (opts.network && (offerRow?.externalSource ?? "") !== opts.network) {
      out.push({ row, result: blank(row, "wrong-network", `This click is on ${offerRow?.name ?? "an offer"} from ${offerRow?.externalSource || "manual offers"}, not the chosen network`, base) })
      continue
    }
    const fileOffer = text(row.offer, 120)
    if (fileOffer && offerRow && fileOffer !== offerRow.externalId && fileOffer !== String(offerRow.id) && fileOffer.toLowerCase() !== offerRow.name.trim().toLowerCase()) {
      out.push({ row, result: blank(row, "offer-mismatch", `The file says offer ${fileOffer}, but this click was on ${offerRow.name}${offerRow.externalId ? ` (${offerRow.externalId})` : ""}`, base) })
      continue
    }

    const params = postbackFor(row, r, offerRow, opts)
    await alignWithExisting(params, r.clickId)
    const money = dollars(row, opts)
    const networkPending = statusKind(text(row.status, 40)) === "pending"
    const res = await processPostback(params, ctx)
    const plan = res.plan
    if (!plan || res.outcome === "error") {
      out.push({ row, result: blank(row, "error", "Couldn't check this row. Try again.", base) })
      continue
    }
    if (plan.match !== "click" && plan.match !== "offerwall-click") {
      out.push({ row, result: blank(row, "not-found", "No click found for this row", base) })
      continue
    }

    const milestone = params.has("is_multi") || offerEvents(offerRow).length > 1
    const result: RowResult = {
      ...blank(row, "credit", ""),
      clickId: plan.clickId,
      publisher: plan.affiliate ? label(plan.affiliate.name, plan.affiliate.visibleAffId, plan.affiliate.id) : null,
      wall: wall?.name ?? null,
      endUser: plan.endUserId,
      offer: plan.offer?.name ?? base.offer,
      payout: plan.publisherPayout,
      revenue: plan.grossRevenue,
      original: money.original,
      points: plan.rewardPoints,
      conversionId: plan.existingConversion?.id ?? null,
      key: plan.existingConversion
        ? `conv:${plan.existingConversion.id}`
        : r.kind === "link" || milestone
          ? `${plan.clickId}|${plan.transactionId ?? ""}`
          : `${plan.clickId}`,
    }

    if (plan.intent === "reverse") {
      if (!plan.existingConversion) {
        out.push({ row, result: { ...result, state: "nothing-to-reverse", message: "Declined or reversed at the network; OfferZoro never credited it", payout: null, revenue: null, points: null } })
      } else {
        out.push({ row, params, result: { ...result, state: opts.reverse ? "reverse" : "reverse-skipped" } })
      }
      continue
    }
    if (plan.existingConversion) {
      out.push({ row, networkPending, result: { ...result, state: "delivered" } })
      continue
    }
    if (networkPending) {
      out.push({
        row,
        result: { ...result, state: "network-pending", message: "Still pending at the network. Upload it again once the network confirms it.", payout: null, points: null },
      })
      continue
    }
    if (plan.status === "rejected") {
      out.push({ row, result: { ...result, state: "blocked", message: `Not credited: ${plan.blocked ?? "blocked traffic"}` } })
      continue
    }
    out.push({
      row,
      params,
      result: {
        ...result,
        state: "credit",
        message:
          (plan.status === "approved"
            ? "Missing on OfferZoro; will be credited, approved and its postbacks sent"
            : "Missing on OfferZoro; will be credited as pending for your approval") +
          (money.missingRate ? `. No ${money.missingRate} rate given, so the offer's listed payout is used` : ""),
      },
    })
  }

  // Conversions OfferZoro already has: what they still need.
  const existingIds = out.filter((p) => p.result.conversionId && p.result.state !== "credit").map((p) => p.result.conversionId!)
  const details = await existingDetails(existingIds)
  for (const p of out) {
    const id = p.result.conversionId
    if (!id) continue
    const e = details.get(id)
    if (!e) continue
    p.existing = e
    const pendingAtNetwork = !!p.networkPending
    p.result.payout = e.payout
    p.result.points = e.points
    p.result.revenue = e.revenue
    // What was recorded, not the file's amount.
    p.result.original = null
    const closed = ["rejected", "chargeback", "reversed"].includes(e.status)
    if (p.result.state === "reverse" || p.result.state === "reverse-skipped") {
      if (closed) {
        p.result.state = "rejected-before"
        p.result.message = "Already rejected or reversed"
      } else {
        p.result.message =
          p.result.state === "reverse"
            ? e.status === "approved"
              ? "Will be reversed; the payout comes off the publisher's balance and the user's points are taken back"
              : "Will be rejected; it was still pending"
            : "Marked reversed in the file; left as is (reversals are off)"
      }
      continue
    }
    if (p.result.state !== "delivered") continue
    if (closed) {
      p.result.state = "rejected-before"
      p.result.message = "Rejected or reversed earlier; not changed"
    } else if (e.status === "pending") {
      p.result.state = opts.approve && !pendingAtNetwork ? "approve" : "pending"
      p.result.message = pendingAtNetwork
        ? "Recorded earlier; still pending at the network too, so it stays pending"
        : opts.approve
          ? "Recorded earlier but still pending; will be approved and its postbacks sent"
          : "Recorded earlier, waiting for your approval"
    } else if (e.status === "approved") {
      const missing = owed(e)
      if (missing.length) {
        p.result.state = "resend"
        p.result.message = `Credited earlier, but the ${missing.join(" and the ")}; it will be sent again`
      } else {
        p.result.message =
          e.pubExpected || e.rewardExpected ? "Credited earlier and its postbacks were delivered" : "Credited earlier (no postback address to send to)"
      }
    } else {
      p.result.state = "rejected-before"
      p.result.message = `Status is ${e.status}; not changed`
    }
  }
  return out
}

// ---------------------------------------------------------------- applying --

/** Queue the publisher and reward postbacks a conversion owes, due now. */
async function queueOwed(conversionId: number): Promise<number[]> {
  await ensureOutboundTable()
  const ids = [await queuePostback({ kind: "publisher", conversionId, event: "approved", requeue: true })]
  const built = await rewardPayloadFor(db, conversionId, "confirmed")
  if (built) {
    ids.push(
      await queuePostback({ kind: "reward", conversionId, event: "confirmed", offerwallId: built.offerwallId, payload: built.payload, requeue: true }),
    )
  }
  const list = sql.join(ids.map((id) => sql`${id}`), sql`, `)
  const due = await db.execute(sql`
    update "outbound_postback" set "next_attempt_at" = now(), "updated_at" = now()
    where "id" in (${list}) and "status" in ('queued', 'retry')
    returning "id"
  `)
  return (due.rows as { id: number }[]).map((r) => Number(r.id))
}

/** Pending -> approved, with the money moved, exactly once. */
async function approvePending(conversionId: number): Promise<boolean> {
  const done = await db.transaction(async (tx) => {
    const [c] = await tx
      .update(conversion)
      .set({ status: "approved", updatedAt: new Date() })
      .where(and(eq(conversion.id, conversionId), eq(conversion.status, "pending")))
      .returning({ affiliateId: conversion.affiliateId, clickId: conversion.clickId, payout: conversion.payout })
    if (!c) return false
    const amount = Number(c.payout ?? 0) || 0
    if (c.affiliateId) {
      await tx
        .update(affiliate)
        .set({
          pendingBalance: sql`GREATEST(COALESCE(${affiliate.pendingBalance}, 0) - ${amount}, 0)`,
          approvedBalance: sql`COALESCE(${affiliate.approvedBalance}, 0) + ${amount}`,
          balance: sql`COALESCE(${affiliate.balance}, 0) + ${amount}`,
        })
        .where(eq(affiliate.id, c.affiliateId))
    }
    await tx.update(offerwallClick).set({ status: "approved" }).where(eq(offerwallClick.clickId, c.clickId))
    return true
  })
  return done
}

/** Send these jobs now, in groups the queue takes at once. */
function deliverAll(jobIds: number[]) {
  for (let i = 0; i < jobIds.length; i += 25) deliverSoon(jobIds.slice(i, i + 25))
}

/**
 * Carry out what planRows worked out, row by row. Each row is checked again
 * right before it is applied, so a postback that arrived meanwhile, or a
 * second admin doing the same upload, can't credit anything twice.
 */
export async function applyRows(rows: UploadRow[], opts: UploadOptions): Promise<RowResult[]> {
  const prepared = await planRows(rows, opts)
  const ctx: PostbackContext = { source: "upload", approval: opts.approve ? "auto" : "manual" }
  const jobs: number[] = []
  const results: RowResult[] = []

  for (const p of prepared) {
    const r = { ...p.result }
    try {
      if (r.state === "credit" && p.params) {
        const res = await processPostback(p.params, ctx)
        if (res.outcome === "recorded") {
          r.done = true
          r.conversionId = Number(res.body.conversion_id ?? 0) || null
          r.message = opts.approve ? "Credited and approved; postbacks are on their way" : "Credited as pending; approve it in Conversions"
        } else if (res.outcome === "duplicate") {
          r.state = "delivered"
          r.message = "Credited a moment ago by another postback or upload"
          r.conversionId = Number(res.body.conversion_id ?? 0) || null
        } else if (res.outcome === "blocked") {
          r.state = "blocked"
          r.message = String(res.body.message ?? "Blocked traffic")
        } else {
          r.state = "error"
          r.message = "Couldn't credit this row. Try again."
        }
      } else if (r.state === "reverse" && p.params) {
        const res = await processPostback(p.params, ctx)
        r.done = res.outcome === "reversed"
        if (r.done) r.message = String(res.body.message ?? "Reversed")
        else {
          r.state = "rejected-before"
          r.message = "Already rejected or reversed"
        }
      } else if (r.state === "approve" && r.conversionId) {
        if (await approvePending(r.conversionId)) {
          jobs.push(...(await queueOwed(r.conversionId)))
          r.done = true
          r.message = "Approved; postbacks are on their way"
          await writePostbackLog({
            source: "upload",
            query: null,
            ip: null,
            outcome: "approved",
            matchedBy: `Click ${r.clickId}`,
            message: `Conversion #${r.conversionId} approved from an uploaded report (line ${r.line})`,
            conversionId: r.conversionId,
            affiliateId: null,
            clickId: r.clickId,
            httpStatus: 200,
          })
        } else {
          r.state = "delivered"
          r.message = "Already approved"
        }
      } else if (r.state === "resend" && r.conversionId) {
        const ids = await queueOwed(r.conversionId)
        jobs.push(...ids)
        r.done = true
        r.message = "Postbacks sent again; failures keep retrying automatically"
        await writePostbackLog({
          source: "upload",
          query: null,
          ip: null,
          outcome: "resent",
          matchedBy: `Click ${r.clickId}`,
          message: `Postbacks for conversion #${r.conversionId} sent again from an uploaded report (line ${r.line})`,
          conversionId: r.conversionId,
          affiliateId: null,
          clickId: r.clickId,
          httpStatus: 200,
        })
      }
    } catch (error) {
      console.error("[missing-postbacks] row failed:", error)
      r.state = "error"
      r.done = false
      r.message = "Couldn't apply this row. Try again."
    }
    results.push(r)
  }

  deliverAll([...new Set(jobs)])
  return results
}

/** Just the preview results. */
export async function checkRows(rows: UploadRow[], opts: UploadOptions): Promise<RowResult[]> {
  return (await planRows(rows, opts)).map((p) => p.result)
}
