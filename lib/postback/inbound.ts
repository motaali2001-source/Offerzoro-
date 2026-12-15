// THE inbound postback. Every network callback, whichever URL it hits
// (/api/postback, /api/track/postback, /api/offerwall/postback,
// /api/networks/{slug}/postback), is read, matched and recorded here.
//
// Matching, in order:
//   1. Our click ID, found in ANY parameter the network sent back
//      (click_id, sub1, subid, aff_sub, user_id, ... or any other name).
//      That gives the exact click: publisher, offer, IP, their click ID and
//      their sub IDs 1-5, all as captured when the visitor clicked.
//   2. An offerwall end user's latest open click (end_user_id / sub2 / user_id).
//   3. The publisher's ID (aff_id / user_id = account number, or an old AFF-... code).
//   4. Nothing: still recorded, as unmatched, for an admin to review.
//
// A status like "reversed" or "chargeback" undoes the matching conversion
// instead of creating one.

import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm"
import { reverseApproved } from "@/lib/admin/reversals"
import { db } from "@/lib/db"
import { affiliate, chargeback, click, conversion, offer, offerwall, offerwallClick, offerwallNetwork } from "@/lib/db/schema"
import { getDefaultPublisherCutPercent, safeAmount } from "@/lib/settings"
import { getConversionApprovalMode } from "@/lib/app-settings"
import { DEFAULT_COUNTRY, resolveConversionCountry } from "@/lib/geo"
import { ensureConversionColumns, ensureNumericPublisherIds } from "@/lib/db/ensure-schema"
import { cleanParam, lockConversionKey, redactSecrets, type DbTx } from "@/lib/postback-utils"
import { buildPostbackUrl, publisherMacros } from "@/lib/publisher-postback"
import { deliverSoon, ensureOutboundTable, kickOutboundQueue, queuePostback } from "@/lib/postback/outbound"
import type { OfferwallPostbackMacros } from "@/lib/offerwall-postback"
import { createHash, timingSafeEqual } from "crypto"
import { affiliateOffer } from "@/lib/db/schema"
import { findEvent, offerEvents, publisherPayout, wallPoints } from "@/lib/payout-rules"
import { looksLikeClickId } from "@/lib/tracking"
import { writePostbackLog } from "@/lib/postback/log"
import { findBlock, getActiveBoost } from "@/lib/offerwall-admin/store"
import { levelBonusFor, withLevelBonus } from "@/lib/programs/levels"
import { blockLabel, findBlock as findTrafficBlock } from "@/lib/fraud/blocks"
import { ensureOpsSchema } from "@/lib/ops/schema"

export type PostbackSource = "global" | "track" | "offerwall" | "network" | "test" | "replay" | "upload"

export interface PostbackContext {
  source: PostbackSource
  /** Custom network slug when the call came in on /api/networks/{slug}/postback. */
  networkSlug?: string | null
  /** IP of the server that called us (the network), for the log. */
  callerIp?: string | null
  /** Work out what would happen, write nothing, send nothing. */
  dryRun?: boolean
  /**
   * Overrides the Settings approval mode for matched conversions: "auto"
   * approves them on arrival and sends their postbacks, "manual" keeps them
   * pending. Used by the missing-postback upload, where the admin decides.
   */
  approval?: "auto" | "manual"
}

export type Outcome =
  | "recorded"
  | "duplicate"
  | "reversed"
  | "affiliate-only"
  | "unmatched"
  | "blocked"
  | "ignored"
  | "invalid"
  | "auth-failed"
  | "error"

export interface PostbackPlan {
  intent: "credit" | "reverse"
  match: "click" | "offerwall-click" | "end-user" | "affiliate" | "none"
  matchedBy: string | null
  clickId: string | null
  publisherClickId: string | null
  subs: (string | null)[]
  endUserId: string | null
  affiliate: { id: number; visibleAffId: string | null; name: string | null } | null
  offer: { id: number; name: string; externalId: string | null } | null
  transactionId: string | null
  grossRevenue: number
  publisherPayout: number
  rewardPoints: number | null
  status: "pending" | "approved" | "rejected"
  /** Set when an admin blocked this offerwall user or IP. */
  blocked: string | null
  country: string | null
  ip: string | null
  existingConversion: { id: number; status: string } | null
  publisherPostbackUrl: string | null
  networkValues: Record<string, string>
  /** The publisher's level bonus included in publisherPayout. */
  levelBonus: { key: string; name: string; pct: number; amount: number } | null
}

export interface PostbackResult {
  httpStatus: number
  outcome: Outcome
  body: Record<string, unknown>
  plan?: PostbackPlan
}

// ---------------------------------------------------------------- reading --

// Accept a broad set of names, any case. Unexpanded macros ("{payout}",
// "[SUB1]") and empty values count as missing.
interface Params {
  get: (...keys: string[]) => string | null
  entries: [string, string][]
  raw: string | null
  payout: string | null
  rewardValue: string | null
  offerId: string | null
  offerName: string | null
  txid: string | null
  endUserId: string | null
  statusRaw: string | null
  intent: "credit" | "reverse"
  networkSubs: (string | null)[]
  /** Multi-event offers (AdBreak [MULTI_EVENT]=true): one conversion per event. */
  multiEvent: boolean
  eventId: string | null
  eventName: string | null
  /** The network's own transaction ID as sent (txid below may add the event). */
  rawTxid: string | null
  /** How many of the network's reward points make $1 (e.g. AdBreak placement ratio). */
  pointsPerUsd: number | null
}

const REVERSE_STATUS = /^(rejected?|declined?_by_advertiser|reversed?|reversal|charge[_ -]?back|charged[_ -]?back|cancel+ed|cancel|declined?|fraud|refund(ed)?|void(ed)?|invalid|deleted?|-1)$/i

function readParams(sp: URLSearchParams): Params {
  const map = new Map<string, string>()
  const entries: [string, string][] = []
  for (const [k, v] of sp.entries()) {
    const value = cleanParam(v)
    if (value === null) continue
    const key = k.toLowerCase()
    if (!map.has(key)) {
      map.set(key, value)
      entries.push([key, value])
    }
  }
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const v = map.get(k.toLowerCase())
      if (v !== undefined) return v
    }
    return null
  }
  const statusRaw = get("status", "conversion_status", "state", "event_status", "action", "type")
  const rawTxid = get("txid", "txn_id", "transaction_id", "transactionid", "trans_id", "order_id", "conversion_id", "lead_id")
  const eventId = get("event_id", "eid", "goal_id")
  const multiEvent = /^(true|1|yes)$/i.test(get("is_multi", "multi_event", "multievent") ?? "")
  // Each event of a multi-event offer is its own conversion, so the event ID
  // is part of the transaction key. A rejection for that event carries the
  // same pair and undoes only that event.
  const eventTxid = multiEvent && eventId ? `${rawTxid ?? "ev"}:${eventId}` : rawTxid ?? eventId
  return {
    get,
    entries,
    raw: redactSecrets(sp) || null,
    payout: get("payout", "revenue", "payout_amount", "commission", "amount", "sum", "usd", "price"),
    rewardValue: get("reward", "reward_value", "rewardvalue", "reward_amount", "points", "currency_value", "virtual_currency", "vc_amount", "value"),
    offerId: get("offer_id", "offerid", "campaign_id", "campaignid", "oid"),
    offerName: get("offer_name", "offername", "campaign_name", "campaignname"),
    txid: eventTxid,
    endUserId: get("end_user_id", "external_user_id", "identity_id", "player_id", "uid"),
    statusRaw,
    intent: statusRaw && REVERSE_STATUS.test(statusRaw.trim()) ? "reverse" : "credit",
    networkSubs: [get("sub1", "s1"), get("sub2", "s2"), get("sub3", "s3"), get("sub4", "s4"), get("sub5", "s5")],
    multiEvent,
    eventId,
    eventName: get("event_name", "ename", "goal_name"),
    rawTxid,
    pointsPerUsd: (() => {
      const n = Number(get("points_per_usd", "reward_rate", "currency_rate", "ratio"))
      return Number.isFinite(n) && n > 0 ? n : null
    })(),
  }
}

// Names networks most often use to echo our click ID, best first. Any
// other parameter is still tried afterwards.
const CLICK_KEYS = [
  "click_id", "clickid", "offerzoro_click_id", "aff_click_id", "cid", "click", "sub1", "s1", "subid", "sub_id",
  "subid1", "aff_sub", "aff_sub1", "sid", "tid", "ref_id", "ref", "partner_click_id", "external_id",
  "user_id", "userid", "your_user_id", "identity_id", "uid", "p1",
  "sub2", "sub3", "sub4", "sub5", "sub6", "sub7", "sub8", "sub9", "sub10", "s2", "s3", "s4", "s5",
]
// Never a click ID.
const VALUE_KEYS = new Set([
  "payout", "revenue", "payout_amount", "commission", "amount", "sum", "usd", "price", "reward", "reward_value",
  "rewardvalue", "reward_amount", "points", "currency_value", "virtual_currency", "vc_amount", "value", "status",
  "conversion_status", "state", "currency", "country", "ip", "offer_name", "offername", "campaign_name",
  "timestamp", "time", "date", "hash", "signature", "sig",
])

function clickCandidates(p: Params): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = []
  const seen = new Set<string>()
  const push = (key: string, value: string | null) => {
    if (!value || seen.has(value) || !looksLikeClickId(value)) return
    seen.add(value)
    out.push({ key, value })
  }
  for (const k of CLICK_KEYS) push(k, p.get(k))
  for (const [k, v] of p.entries) if (!VALUE_KEYS.has(k)) push(k, v)
  return out.slice(0, 40)
}

const AFF_KEYS = ["aff_id", "affiliate_id", "affid", "pub_id", "publisher_id", "user_id", "userid", "your_user_id", "identity_id"]
const PUBLIC_AFF_ID = /^AFF-[A-Z0-9]+$/i

// ---------------------------------------------------------------- money --

// When a network sends only a reward in its own points (AdBreak "Reward
// Value") and the URL doesn't say its ratio (points_per_usd=), assume 100.
const DEFAULT_POINTS_PER_DOLLAR = 100
// A conversion is never stored at $0.00.
const MIN_GROSS_DOLLARS = 0.01

/**
 * A milestone (multi-event) conversion: the network says so (is_multi=true),
 * or the offer has more than one milestone. Each milestone is its own
 * conversion, paid on its own.
 */
function isMilestone(p: Params, offerRow: { conversionEvents?: unknown } | undefined | null): boolean {
  return p.multiEvent || offerEvents(offerRow).length > 1
}

/**
 * The two amounts of one conversion.
 *
 *  revenue — what the network actually paid OfferZoro (its postback payout,
 *            e.g. AdBreak's $20), else the listed payout. Admins see this.
 *  basis   — the gross amount the publisher's payout is worked out from
 *            (payout = basis minus your margin). It is what the publisher
 *            SAW on the offer: the milestone's listed payout for a
 *            milestone, the offer's listed payout otherwise.
 *            When the network pays LESS than listed, its real payout is the
 *            basis instead, so the publisher is never paid more than
 *            OfferZoro received minus its margin. Paying more than listed
 *            leaves the publisher at what they were shown.
 *
 * Example, 10% margin: listed $20, AdBreak pays $20 → publisher $18.
 * AdBreak pays $15 → publisher $13.50. AdBreak pays $25 → publisher $18.
 */
function amountsFor(p: Params, offerRow: OfferRow | undefined | null): { basis: number; revenue: number; milestone: boolean } {
  const milestone = isMilestone(p, offerRow)
  const sent = p.payout !== null ? Number(p.payout) : NaN
  const network = Number.isFinite(sent) && sent >= 0 ? roundMoney(sent) : null
  const offerListed = safeAmount(offerRow?.payoutAmount, 0)
  const ev = milestone ? findEvent(offerRow, p.eventId, p.eventName) : null
  const evListed = ev && Number.isFinite(Number(ev.payout)) ? Math.max(0, Number(ev.payout)) : null
  const listed = milestone ? evListed : offerListed > 0 ? offerListed : null
  const fromReward = p.rewardValue ? safeAmount(p.rewardValue, 0) / (p.pointsPerUsd ?? DEFAULT_POINTS_PER_DOLLAR) : 0
  const shown = listed !== null && network !== null ? Math.min(listed, network) : listed
  const basis = roundMoney(shown ?? network ?? (fromReward > 0 ? fromReward : milestone ? 0 : MIN_GROSS_DOLLARS))
  return { basis, revenue: network ?? basis, milestone }
}

/** A publisher's custom commission on this offer, if an admin set one. */
async function customCommissionFor(affiliateId: number | null | undefined, offerId: number | null | undefined): Promise<string | null> {
  if (!affiliateId || !offerId) return null
  const [row] = await db
    .select({ custom: affiliateOffer.customCommission })
    .from(affiliateOffer)
    .where(and(eq(affiliateOffer.affiliateId, affiliateId), eq(affiliateOffer.offerId, offerId)))
    .limit(1)
  return row?.custom ?? null
}

/** Money is kept to 4 decimals (offerwall milestones often pay under a cent). */
function roundMoney(n: number): number {
  return Math.round(n * 10000) / 10000
}

/** Money as stored: 4 decimals. */
const money = (n: number) => roundMoney(n).toFixed(4)

// ---------------------------------------------------------------- matching --

type OfferRow = typeof offer.$inferSelect
type ClickRow = typeof click.$inferSelect
type AffRow = typeof affiliate.$inferSelect
type WallRow = { click: typeof offerwallClick.$inferSelect; wall: typeof offerwall.$inferSelect; offerData: OfferRow }

type Match =
  | { kind: "click"; matchedBy: string; clk: ClickRow; offerData: OfferRow | undefined; aff: AffRow | undefined }
  | { kind: "offerwall-click" | "end-user"; matchedBy: string; row: WallRow; aff: AffRow | undefined }
  | { kind: "affiliate"; matchedBy: string; aff: AffRow; offerData: OfferRow | undefined }
  | { kind: "none"; matchedBy: null; offerData: OfferRow | undefined }

function isWallMatch(m: Match): m is Extract<Match, { row: WallRow }> {
  return m.kind === "offerwall-click" || m.kind === "end-user"
}

function matchedOffer(m: Match): OfferRow | undefined {
  return isWallMatch(m) ? m.row.offerData : (m as Exclude<Match, { row: WallRow }>).offerData
}

async function findOfferByNetworkId(p: Params, networkSlug?: string | null): Promise<OfferRow | undefined> {
  if (!p.offerId) return undefined
  const rows = await db.select().from(offer).where(eq(offer.externalId, p.offerId)).limit(10)
  if (networkSlug) {
    const own = rows.find((r) => r.externalSource === `network:${networkSlug}`)
    if (own) return own
  }
  return rows[0]
}

async function loadAffiliate(id: number): Promise<AffRow | undefined> {
  const [row] = await db.select().from(affiliate).where(eq(affiliate.id, id)).limit(1)
  return row
}

async function match(p: Params, ctx: PostbackContext): Promise<Match> {
  const candidates = clickCandidates(p)
  if (candidates.length) {
    const values = candidates.map((c) => c.value)
    const [clicks, wallRows] = await Promise.all([
      db.select().from(click).where(inArray(click.clickId, values)),
      db
        .select({ click: offerwallClick, wall: offerwall, offerData: offer })
        .from(offerwallClick)
        .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
        .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
        .where(inArray(offerwallClick.clickId, values)),
    ])
    const byClick = new Map(clicks.map((c) => [c.clickId, c]))
    const byWall = new Map(wallRows.map((r) => [r.click.clickId, r]))
    for (const c of candidates) {
      const clk = byClick.get(c.value)
      if (clk) {
        const [[offerData], aff] = await Promise.all([
          db.select().from(offer).where(eq(offer.id, clk.offerId)).limit(1),
          loadAffiliate(clk.affiliateId),
        ])
        return { kind: "click", matchedBy: c.key, clk, offerData, aff }
      }
      const row = byWall.get(c.value)
      if (row) return { kind: "offerwall-click", matchedBy: c.key, row, aff: await loadAffiliate(row.wall.affiliateId) }
    }
  }

  // Offerwall end user: their most recent open click.
  if (p.intent === "credit") {
    const endUsers: [string, string | null][] = [
      ["end_user_id", p.endUserId],
      ["sub2", p.get("sub2")],
      ["user_id", p.get("user_id", "userid")],
    ]
    const tried = new Set<string>()
    for (const [key, value] of endUsers) {
      if (!value || tried.has(value)) continue
      tried.add(value)
      const [row] = await db
        .select({ click: offerwallClick, wall: offerwall, offerData: offer })
        .from(offerwallClick)
        .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
        .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
        .where(and(eq(offerwallClick.externalUserId, value), eq(offerwallClick.status, "clicked")))
        .orderBy(desc(offerwallClick.createdAt))
        .limit(1)
      if (row) return { kind: "end-user", matchedBy: key, row, aff: await loadAffiliate(row.wall.affiliateId) }
    }
  }

  // Publisher's affiliate ID. Numbers only from affiliate-ID parameters
  // (a bare "3" in sub1 is not an affiliate); AFF-... codes from anywhere.
  const affCandidates: { key: string; value: string; numeric: boolean }[] = []
  for (const key of AFF_KEYS) {
    const v = p.get(key)
    if (!v) continue
    if (/^\d{1,9}$/.test(v)) affCandidates.push({ key, value: v, numeric: true })
    else if (PUBLIC_AFF_ID.test(v)) affCandidates.push({ key, value: v.toUpperCase(), numeric: false })
  }
  for (const [key, v] of p.entries) {
    if (PUBLIC_AFF_ID.test(v) && !affCandidates.some((c) => c.value === v.toUpperCase())) {
      affCandidates.push({ key, value: v.toUpperCase(), numeric: false })
    }
  }
  if (affCandidates.length) {
    const nums = affCandidates.filter((c) => c.numeric).map((c) => Number(c.value))
    const codes = affCandidates.filter((c) => !c.numeric).map((c) => c.value)
    const allCodes = [...codes, ...affCandidates.filter((c) => c.numeric).map((c) => c.value)]
    const conds = [
      ...(nums.length ? [inArray(affiliate.id, nums)] : []),
      ...(allCodes.length ? [inArray(affiliate.visibleAffId, allCodes)] : []),
      ...(codes.length ? [inArray(affiliate.legacyAffId, codes)] : []),
    ]
    const affs = await db.select().from(affiliate).where(conds.length > 1 ? or(...conds) : conds[0])
    for (const c of affCandidates) {
      const aff =
        affs.find((a) => (a.visibleAffId || "").toUpperCase() === c.value) ??
        affs.find((a) => (a.legacyAffId || "").toUpperCase() === c.value) ??
        (c.numeric ? affs.find((a) => a.id === Number(c.value)) : undefined)
      if (aff) return { kind: "affiliate", matchedBy: c.key, aff, offerData: await findOfferByNetworkId(p, ctx.networkSlug) }
    }
  }

  return { kind: "none", matchedBy: null, offerData: await findOfferByNetworkId(p, ctx.networkSlug) }
}

// ---------------------------------------------------------------- plan --

async function existingConversion(
  q: DbTx | typeof db,
  m: Match,
  txid: string | null,
  externalOfferId: string | null,
  milestone = false,
): Promise<{ id: number; status: string; payout: string; affiliateId: number; clickId: string; offerId: number; userId: string } | null> {
  const cols = {
    id: conversion.id,
    status: conversion.status,
    payout: conversion.payout,
    affiliateId: conversion.affiliateId,
    clickId: conversion.clickId,
    offerId: conversion.offerId,
    userId: conversion.userId,
  }
  if (m.kind === "click" || m.kind === "offerwall-click" || m.kind === "end-user") {
    const clickId = m.kind === "click" ? m.clk.clickId : m.row.click.clickId
    // A network may report several events for one click, each with its own
    // transaction ID. Offerwall clicks are one conversion each, unless the
    // offer has milestones: then each milestone (transaction) counts.
    const perEvent = m.kind === "click" || milestone || (txid !== null && txid.includes(":"))
    const where =
      perEvent && txid
        ? and(eq(conversion.clickId, clickId), eq(conversion.transactionId, txid))
        : eq(conversion.clickId, clickId)
    const [row] = await q.select(cols).from(conversion).where(where).orderBy(desc(conversion.id)).limit(1)
    return row ?? null
  }
  if (!txid) return null
  const affId = m.kind === "affiliate" ? m.aff.id : 0
  const [row] = await q
    .select(cols)
    .from(conversion)
    .where(
      and(
        eq(conversion.transactionId, txid),
        eq(conversion.affiliateId, affId),
        externalOfferId === null ? isNull(conversion.externalOfferId) : eq(conversion.externalOfferId, externalOfferId),
      ),
    )
    .orderBy(desc(conversion.id))
    .limit(1)
  return row ?? null
}

async function makePlan(p: Params, m: Match, ctx: PostbackContext): Promise<PostbackPlan> {
  // The same cut publishers see on the offer: the offer's own cut, else the
  // platform default from Settings.
  const defaultCut = await getDefaultPublisherCutPercent()
  // Instant (default): an exactly matched conversion is approved on arrival
  // and the publisher's postback fires. Manual: it waits for an admin.
  // Conversions matched only by publisher ID, or not at all, always wait.
  const approval = ctx.approval ?? (await getConversionApprovalMode())

  let offerData: OfferRow | undefined
  let aff: AffRow | undefined
  let clickId: string | null = null
  let publisherClickId: string | null = null
  let subs: (string | null)[] = [null, null, null, null, null]
  let endUserId: string | null = null
  let country: string | null = null
  let ip: string | null = null
  let gross: number
  let net: number
  let points: number | null = null
  let status: "pending" | "approved" | "rejected" = "pending"
  let blocked: string | null = null

  if (m.kind === "click") {
    offerData = m.offerData
    aff = m.aff
    clickId = m.clk.clickId
    publisherClickId = m.clk.publisherClickId
    subs = [m.clk.subId1, m.clk.subId2, m.clk.subId3, m.clk.subId4, m.clk.subId5]
    country = m.clk.country
    ip = m.clk.ipAddress
    const a = amountsFor(p, offerData)
    gross = a.revenue
    net = publisherPayout(a.basis, offerData, { defaultCut, customCommission: await customCommissionFor(m.clk.affiliateId, m.clk.offerId) })
    status = approval === "auto" ? "approved" : "pending"
  } else if (m.kind === "offerwall-click" || m.kind === "end-user") {
    offerData = m.row.offerData
    aff = m.aff
    clickId = m.row.click.clickId
    subs = [m.row.click.subId1, m.row.click.subId2, m.row.click.subId3, m.row.click.subId4, m.row.click.subId5]
    endUserId = m.row.click.externalUserId
    country = m.row.click.country
    ip = m.row.click.ipAddress
    const amounts = amountsFor(p, offerData)
    gross = amounts.revenue
    net = publisherPayout(amounts.basis, offerData, { defaultCut, wallCut: safeAmount(m.row.wall.publisherCutPercent, 0) })
    // End-user points in THIS wall's currency, from the same payout the wall
    // displays, with the boost that was running when they clicked. For a
    // single-step offer that is exactly the number stored on the click.
    const boost = await getActiveBoost(m.row.wall.id, m.row.click.createdAt)
    const shown = !amounts.milestone && m.row.click.status === "clicked" ? m.row.click.pointsAwarded ?? 0 : 0
    points = shown > 0 ? shown : wallPoints(net, m.row.wall, boost?.multiplier ?? 1)
    status = approval === "auto" ? "approved" : "pending"
    const block = await findBlock(m.row.wall.id, m.row.click.externalUserId, m.row.click.ipAddress)
    if (block) {
      status = "rejected"
      blocked = `${block.kind === "ip" ? "IP" : "User"} ${block.value} is blocked${block.reason ? ` (${block.reason})` : ""}`
    }
  } else {
    offerData = matchedOffer(m)
    aff = m.kind === "affiliate" ? m.aff : undefined
    const a = amountsFor(p, offerData)
    gross = a.revenue
    net = publisherPayout(a.basis, offerData, { defaultCut, customCommission: await customCommissionFor(aff?.id, offerData?.id) })
  }

  // Blocked traffic (Fraud → Blocks): an IP, a sub ID, or this publisher on
  // this offer. The conversion is kept for the record but rejected.
  if (aff && offerData && clickId && status !== "rejected" && p.intent !== "reverse") {
    const tb = await findTrafficBlock({ affiliateId: aff.id, offerId: offerData.id, ip, subId: subs[0] })
    if (tb) {
      status = "rejected"
      blocked = `${blockLabel(tb)}${tb.reason ? ` (${tb.reason})` : ""}`
    }
  }
  // The reason is saved for the publisher's Reversals tab (table made outside the transaction).
  if (blocked) await ensureOpsSchema()

  // The publisher's level adds its bonus % on top (never above gross).
  // End-user wall points above were worked out before it, from the base.
  let levelBonus: PostbackPlan["levelBonus"] = null
  if (aff && status !== "rejected" && p.intent !== "reverse") {
    const b = await levelBonusFor(aff.id)
    const r = withLevelBonus(net, gross, b)
    if (b && r.amount > 0) {
      net = r.net
      levelBonus = { ...b, amount: r.amount }
    }
  }

  const existing = await existingConversion(db, m, p.txid, p.offerId, isMilestone(p, matchedOffer(m)))

  let publisherPostbackUrl: string | null = null
  if (aff?.postbackUrl?.trim()) {
    publisherPostbackUrl = buildPostbackUrl(
      aff.postbackUrl,
      publisherMacros(
        {
          id: existing?.id ?? 0,
          clickId: clickId ?? p.txid ?? "",
          publisherClickId,
          payout: money(net),
          revenue: money(gross),
          userReward: points !== null ? String(points) : null,
          externalOfferId: p.offerId,
          offerId: offerData?.id ?? 0,
          offerName: p.offerName || offerData?.name,
          transactionId: p.txid,
          status: p.intent === "reverse" ? "rejected" : "approved",
          country,
          ipAddress: ip,
          externalUserId: endUserId,
          sub1: subs[0],
          sub2: subs[1],
          sub3: subs[2],
          sub4: subs[3],
          sub5: subs[4],
        },
        aff,
        offerData?.name,
      ),
    )
  }

  return {
    intent: p.intent,
    match: m.kind,
    matchedBy: m.matchedBy,
    clickId,
    publisherClickId,
    subs,
    endUserId,
    affiliate: aff ? { id: aff.id, visibleAffId: aff.visibleAffId, name: aff.name } : null,
    offer: offerData ? { id: offerData.id, name: offerData.name, externalId: offerData.externalId } : null,
    transactionId: p.txid,
    grossRevenue: gross,
    publisherPayout: net,
    rewardPoints: points,
    status,
    blocked,
    country,
    ip,
    existingConversion: existing ? { id: existing.id, status: existing.status } : null,
    publisherPostbackUrl,
    networkValues: Object.fromEntries(p.entries),
    levelBonus,
  }
}

// ---------------------------------------------------------------- writing --

async function bumpOfferAndNetwork(tx: DbTx, offerData: OfferRow | undefined, gross: number, delta: 1 | -1) {
  if (!offerData?.id) return
  await tx
    .update(offer)
    .set({
      totalConversions: sql`GREATEST(${offer.totalConversions} + ${delta}, 0)`,
      totalRevenue: sql`GREATEST(COALESCE(${offer.totalRevenue}, 0) + ${delta * gross}, 0)`,
    })
    .where(eq(offer.id, offerData.id))
  const src = offerData.externalSource
  if (src && src.startsWith("network:")) {
    await tx
      .update(offerwallNetwork)
      .set({ totalConversions: sql`GREATEST(${offerwallNetwork.totalConversions} + ${delta}, 0)` })
      .where(eq(offerwallNetwork.slug, src.slice("network:".length)))
  }
}

/** The reward postback an offerwall's app gets for this conversion. */
function rewardMacros(p: Params, row: WallRow, payout: number, points: number, status: "confirmed" | "rejected", txid?: string | null): Partial<OfferwallPostbackMacros> {
  return {
    click_id: row.click.clickId,
    offer_id: row.offerData.externalId || row.click.offerId,
    offer_name: row.offerData.name,
    user_id: row.click.externalUserId,
    user_reward: points,
    points,
    currency: row.wall.currencyName || "Points",
    payout: money(payout),
    status,
    txn_id: txid || p.txid || row.click.clickId,
    transaction_id: txid || p.txid || row.click.clickId,
    sub1: row.click.subId1 || "",
    sub2: row.click.subId2 || "",
    sub3: row.click.subId3 || "",
    sub4: row.click.subId4 || "",
    sub5: row.click.subId5 || "",
    subid: row.click.subId1 || "",
    event_id: isMilestone(p, row.offerData) ? p.eventId || "" : "",
    event_name: isMilestone(p, row.offerData) ? p.eventName || "" : "",
  }
}

/**
 * Record a new conversion and queue its postbacks in ONE transaction, so a
 * recorded conversion can never be missing its publisher or reward postback.
 * Returns the conversion ID and the queued job IDs, or null for a duplicate.
 */
async function record(p: Params, m: Match, plan: PostbackPlan): Promise<{ id: number; jobIds: number[] } | null> {
  const net = plan.publisherPayout
  const gross = plan.grossRevenue
  const offerData = matchedOffer(m)
  const affId = plan.affiliate?.id ?? 0
  const lockKey = plan.clickId ? `click:${plan.clickId}` : p.txid ? `txid:${p.txid}` : null
  const isWall = m.kind === "offerwall-click" || m.kind === "end-user"
  const ownerUserId =
    m.kind === "click"
      ? m.clk.userId
      : m.kind === "offerwall-click" || m.kind === "end-user"
        ? m.row.offerData.userId
        : offerData?.userId ?? (m.kind === "affiliate" ? m.aff.userId : "unmatched")
  // Geo lookup can call out over the network, so do it before taking the lock.
  const country = plan.clickId ? await resolveConversionCountry(plan.country, plan.ip) : DEFAULT_COUNTRY

  return db.transaction(async (tx) => {
    if (lockKey) await lockConversionKey(tx, lockKey)
    if (await existingConversion(tx, m, p.txid, p.offerId, isMilestone(p, matchedOffer(m)))) return null

    const [conv] = await tx
      .insert(conversion)
      .values({
        userId: ownerUserId,
        affiliateId: affId,
        offerId: offerData?.id ?? 0,
        clickId: plan.clickId ?? p.txid ?? `pb_${Date.now()}`,
        publisherClickId: plan.publisherClickId,
        transactionId: p.txid,
        status: plan.status,
        revenue: money(gross),
        payout: money(net),
        publisherEarned: isWall ? money(net) : null,
        userReward: plan.rewardPoints !== null ? plan.rewardPoints.toFixed(2) : null,
        country,
        ipAddress: plan.ip,
        offerName: [p.offerName ?? offerData?.name ?? null, isMilestone(p, offerData) ? p.eventName : null].filter(Boolean).join(" · ") || null,
        externalOfferId: p.offerId ?? offerData?.externalId ?? null,
        externalUserId: plan.endUserId ?? (m.kind === "none" ? p.get("user_id", "userid") : null),
        // The publisher's own sub IDs from their link. When the conversion
        // has no click, keep whatever the network sent back.
        sub1: plan.clickId ? plan.subs[0] : p.networkSubs[0],
        sub2: plan.clickId ? plan.subs[1] : p.networkSubs[1],
        sub3: plan.clickId ? plan.subs[2] : p.networkSubs[2],
        sub4: plan.clickId ? plan.subs[3] : p.networkSubs[3],
        sub5: plan.clickId ? plan.subs[4] : p.networkSubs[4],
        rawPostback: p.raw,
        postbackStatus: plan.status === "rejected" ? "skipped" : "pending",
        ...(plan.blocked ? { postbackResponse: plan.blocked } : {}),
      })
      .returning({ id: conversion.id })

    if (plan.levelBonus && plan.status !== "rejected") {
      await tx.execute(sql`
        insert into "conversion_bonus" ("conversion_id", "affiliate_id", "level_key", "level_name", "pct", "amount")
        values (${conv.id}, ${affId}, ${plan.levelBonus.key}, ${plan.levelBonus.name}, ${plan.levelBonus.pct}, ${plan.levelBonus.amount})
        on conflict do nothing
      `)
    }

    if (plan.status === "rejected") {
      // Blocked user or IP: kept for the record, nothing is credited.
      if (plan.blocked) {
        await tx.execute(sql`
          insert into "reversal_note" ("conversion_id", "reason", "source") values (${conv.id}, ${`Blocked traffic: ${plan.blocked}`.slice(0, 300)}, 'admin')
          on conflict ("conversion_id") do nothing`)
      }
      if (m.kind === "offerwall-click" || m.kind === "end-user") {
        await tx.update(offerwallClick).set({ status: "rejected" }).where(eq(offerwallClick.id, m.row.click.id))
      }
      return { id: conv.id, jobIds: [] }
    }

    if (m.kind === "offerwall-click" || m.kind === "end-user") {
      await tx
        .update(offerwallClick)
        .set({
          status: "converted",
          // Later events of a multi-event offer add to the points already given.
          pointsAwarded: sql`case when ${offerwallClick.status} in ('converted', 'approved') then coalesce(${offerwallClick.pointsAwarded}, 0) + ${plan.rewardPoints ?? 0} else ${plan.rewardPoints ?? 0} end`,
          convertedAt: new Date(),
        })
        .where(eq(offerwallClick.id, m.row.click.id))
      await tx
        .update(offerwall)
        .set({ totalConversions: sql`${offerwall.totalConversions} + 1` })
        .where(eq(offerwall.id, m.row.wall.id))
    }

    if (affId) {
      await tx
        .update(affiliate)
        .set(
          plan.status === "approved"
            ? {
                approvedBalance: sql`COALESCE(${affiliate.approvedBalance}, 0) + ${net}`,
                balance: sql`COALESCE(${affiliate.balance}, 0) + ${net}`,
                totalEarnings: sql`COALESCE(${affiliate.totalEarnings}, 0) + ${net}`,
                totalConversions: sql`${affiliate.totalConversions} + 1`,
                updatedAt: new Date(),
              }
            : {
                pendingBalance: sql`COALESCE(${affiliate.pendingBalance}, 0) + ${net}`,
                totalEarnings: sql`COALESCE(${affiliate.totalEarnings}, 0) + ${net}`,
                totalConversions: sql`${affiliate.totalConversions} + 1`,
                updatedAt: new Date(),
              },
        )
        .where(eq(affiliate.id, affId))
    }

    await bumpOfferAndNetwork(tx, offerData, gross, 1)

    // The postbacks this conversion owes, queued with it.
    const jobIds: number[] = []
    // The user is credited once OfferZoro approves the conversion: now when
    // approval is automatic, otherwise when an admin approves it.
    if ((m.kind === "offerwall-click" || m.kind === "end-user") && plan.status === "approved") {
      jobIds.push(
        await queuePostback(
          {
            kind: "reward",
            conversionId: conv.id,
            event: "confirmed",
            offerwallId: m.row.wall.id,
            payload: rewardMacros(p, m.row, net, plan.rewardPoints ?? 0, "confirmed"),
          },
          tx,
        ),
      )
    }
    if (plan.status === "approved" && affId) {
      jobIds.push(await queuePostback({ kind: "publisher", conversionId: conv.id, event: "approved" }, tx))
    }
    return { id: conv.id, jobIds }
  })
}

/**
 * Undo a conversion the network reversed. Pending: rejected and taken out
 * of the pending balance. Approved: the conversion is marked reversed and its
 * payout comes off the publisher's available balance at once (it can go below
 * zero if it was already withdrawn).
 */
async function reverse(p: Params, m: Match): Promise<{ id: number; result: "rejected" | "chargeback" | "already"; jobIds: number[] } | null> {
  const lockKey =
    m.kind === "click" ? `click:${m.clk.clickId}` : m.kind === "offerwall-click" || m.kind === "end-user" ? `click:${m.row.click.clickId}` : p.txid ? `txid:${p.txid}` : null
  return db.transaction(async (tx) => {
    if (lockKey) await lockConversionKey(tx, lockKey)
    const target = await existingConversion(tx, m, p.txid, p.offerId, isMilestone(p, matchedOffer(m)))
    if (!target) return null
    const amount = safeAmount(target.payout, 0)

    // The publisher's app credited their user when the conversion came in,
    // so it is told to take those points back (as networks do to us).
    const takeBack = async (): Promise<number[]> => {
      if (m.kind !== "offerwall-click" && m.kind !== "end-user") return []
      const [conv] = await tx
        .select({ userReward: conversion.userReward, payout: conversion.payout, transactionId: conversion.transactionId })
        .from(conversion)
        .where(eq(conversion.id, target.id))
        .limit(1)
      const points = Math.round(safeAmount(conv?.userReward, 0))
      const payload = rewardMacros(p, m.row, safeAmount(conv?.payout, 0), points, "rejected", conv?.transactionId)
      return [await queuePostback({ kind: "reward", conversionId: target.id, event: "rejected", offerwallId: m.row.wall.id, payload }, tx)]
    }

    if (target.status === "pending") {
      await tx.update(conversion).set({ status: "rejected", updatedAt: new Date() }).where(eq(conversion.id, target.id))
      if (target.affiliateId) {
        await tx
          .update(affiliate)
          .set({
            pendingBalance: sql`GREATEST(COALESCE(${affiliate.pendingBalance}, 0) - ${amount}, 0)`,
            totalEarnings: sql`GREATEST(COALESCE(${affiliate.totalEarnings}, 0) - ${amount}, 0)`,
            totalConversions: sql`GREATEST(${affiliate.totalConversions} - 1, 0)`,
          })
          .where(eq(affiliate.id, target.affiliateId))
      }
      // Multi-event offers: the click stays converted while another event of it still counts.
      const [others] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(conversion)
        .where(and(eq(conversion.clickId, target.clickId), sql`${conversion.id} <> ${target.id}`, sql`${conversion.status} not in ('rejected', 'chargeback')`))
      if (!others?.n) {
        await tx.update(offerwallClick).set({ status: "rejected" }).where(eq(offerwallClick.clickId, target.clickId))
      }
      return { id: target.id, result: "rejected" as const, jobIds: await takeBack() }
    }

    if (target.status === "approved") {
      // The money comes back off the publisher's balance right away.
      const done = await reverseApproved(tx, target.id, `Reversed by network (status=${p.statusRaw ?? "reversed"})`)
      if (!done.ok) return { id: target.id, result: "already" as const, jobIds: [] }
      return { id: target.id, result: "chargeback" as const, jobIds: await takeBack() }
    }

    return { id: target.id, result: "already" as const, jobIds: [] }
  })
}

// ---------------------------------------------------------------- checks --

/**
 * AdBreak Media signs each postback: hash = SHA256(user_id + offer_id + txid + secret).
 * When ADBREAK_SECRET_KEY is set and the call says network=adbreak, the hash
 * must match. Without the secret, the URL token alone protects the endpoint.
 */
function adbreakSignatureProblem(sp: URLSearchParams): string | null {
  const network = (sp.get("network") || "").toLowerCase()
  if (network !== "adbreak") return null
  const secret = process.env.ADBREAK_SECRET_KEY?.trim()
  if (!secret) return null
  const hash = (sp.get("hash") || "").trim().toLowerCase()
  if (!hash) return "Missing hash"
  const expected = createHash("sha256")
    .update(`${sp.get("user_id") ?? ""}${sp.get("offer_id") ?? ""}${sp.get("txid") ?? ""}${secret}`)
    .digest("hex")
  const a = Buffer.from(hash)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b) ? null : "Hash does not match"
}

/**
 * Some networks (AdBreak Media) treat any reply containing "fail" or "error"
 * as a failed delivery and keep retrying, even with HTTP 200. Successful
 * replies never contain those words.
 */
function cleanSuccessBody(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(body)) {
    out[k] = typeof v === "string" ? v.replace(/fail(ed|ure|s)?/gi, "not delivered").replace(/errors?/gi, "issue") : v
  }
  return out
}

// ---------------------------------------------------------------- entry --

function describeMatch(plan: PostbackPlan): string {
  const by = plan.matchedBy ? `"${plan.matchedBy}"` : ""
  switch (plan.match) {
    case "click":
      return `Click ${plan.clickId} found in ${by}`
    case "offerwall-click":
      return `Offerwall click ${plan.clickId} found in ${by}`
    case "end-user":
      return `Offerwall user ${plan.endUserId} (from ${by}), latest open click ${plan.clickId}`
    case "affiliate":
      return `No click ID came back; publisher ${plan.affiliate?.visibleAffId ?? plan.affiliate?.id} found in ${by}`
    default:
      return "No click ID or publisher ID came back"
  }
}

/** Read, match and record one inbound postback. Never throws. */
export async function processPostback(sp: URLSearchParams, ctx: PostbackContext): Promise<PostbackResult> {
  const p = readParams(sp)
  let plan: PostbackPlan | undefined
  let result: PostbackResult

  try {
    const signature = adbreakSignatureProblem(sp)
    if (signature && !ctx.dryRun) {
      await logRejectedPostback(sp, ctx, 403, `AdBreak signature check: ${signature}`)
      return { httpStatus: 403, outcome: "auth-failed", body: { message: "Signature check did not pass" } }
    }
    await ensureConversionColumns()
    await ensureNumericPublisherIds()
    await ensureOutboundTable()
    const m = await match(p, ctx)
    plan = await makePlan(p, m, ctx)
    const matchText = describeMatch(plan)

    if (ctx.dryRun) {
      const wouldBe: Outcome =
        plan.intent === "reverse"
          ? plan.existingConversion ? "reversed" : "ignored"
          : plan.existingConversion
            ? "duplicate"
            : plan.status === "rejected"
              ? "blocked"
              : plan.match === "none"
              ? "unmatched"
              : plan.match === "affiliate"
                ? "affiliate-only"
                : "recorded"
      return { httpStatus: 200, outcome: wouldBe, body: { success: true, dryRun: true, outcome: wouldBe, match: matchText }, plan }
    }

    if (plan.intent === "reverse") {
      const r = await reverse(p, m)
      result = r
        ? {
            httpStatus: 200,
            outcome: r.result === "already" ? "ignored" : "reversed",
            body: {
              success: true,
              message:
                r.result === "rejected"
                  ? "Conversion reversed (was pending, now rejected)"
                  : r.result === "chargeback"
                    ? "Conversion reversed (was approved, chargeback opened)"
                    : "Conversion was already reversed or rejected",
              conversion_id: r.id,
            },
          }
        : { httpStatus: 200, outcome: "ignored", body: { success: true, message: "Reversal for a conversion we don't have; nothing to undo" } }
      if (r) plan.existingConversion = { id: r.id, status: r.result }
      if (r?.jobIds.length) {
        deliverSoon(r.jobIds)
        result.body.rewardPostback = "queued"
      }
    } else {
      const recorded = await record(p, m, plan)
      const conversionId = recorded?.id ?? null
      if (recorded === null || conversionId === null) {
        result = {
          httpStatus: 200,
          outcome: "duplicate",
          body: { success: true, duplicate: true, message: "Already recorded", conversion_id: plan.existingConversion?.id ?? null },
        }
      } else {
        plan.existingConversion = { id: conversionId, status: plan.status }
        const outcome: Outcome =
          plan.status === "rejected" ? "blocked" : plan.match === "none" ? "unmatched" : plan.match === "affiliate" ? "affiliate-only" : "recorded"
        const body: Record<string, unknown> = {
          success: true,
          message:
            plan.status === "rejected"
              ? `Conversion recorded as rejected: ${plan.blocked}`
              : outcome === "unmatched"
              ? "Conversion recorded (unmatched, needs admin attribution)"
              : plan.status === "approved"
                ? "Conversion recorded and auto-approved"
                : "Conversion recorded (pending approval)",
          status: plan.status,
          conversion_id: conversionId,
          click_id: plan.clickId,
          matched_by: plan.matchedBy,
        }

        // Committed, with its postbacks queued in the same transaction. They
        // are sent right after this answer, so the network gets its 200 at
        // once and a slow publisher server can't make it time out and retry.
        // Anything not delivered is retried automatically.
        if (m.kind === "offerwall-click" || m.kind === "end-user") {
          body.rewardPostback = plan.status === "rejected" ? "not sent (blocked)" : "queued"
          body.pointsAwarded = plan.rewardPoints
        }
        if (plan.affiliate) {
          body.publisherPostback = plan.status === "approved" ? "queued" : "sent when approved"
        }
        deliverSoon(recorded.jobIds)
        result = { httpStatus: 200, outcome, body }
      }
    }

    await writePostbackLog({
      source: ctx.source + (ctx.networkSlug ? `:${ctx.networkSlug}` : ""),
      query: p.raw,
      ip: ctx.callerIp ?? null,
      outcome: result.outcome,
      matchedBy: matchText,
      message: String(result.body.message ?? ""),
      conversionId: plan.existingConversion?.id ?? null,
      affiliateId: plan.affiliate?.id ?? null,
      clickId: plan.clickId,
      httpStatus: result.httpStatus,
    })
    if (result.httpStatus === 200) result = { ...result, body: cleanSuccessBody(result.body) }
    // Also send any earlier postbacks that are due for a retry.
    kickOutboundQueue()
    return { ...result, plan }
  } catch (error) {
    console.error("[postback] error:", error)
    const message = error instanceof Error ? error.message : "Internal error"
    if (!ctx.dryRun) {
      await writePostbackLog({
        source: ctx.source + (ctx.networkSlug ? `:${ctx.networkSlug}` : ""),
        query: p.raw,
        ip: ctx.callerIp ?? null,
        outcome: "error",
        matchedBy: plan ? describeMatch(plan) : null,
        message,
        conversionId: null,
        affiliateId: plan?.affiliate?.id ?? null,
        clickId: plan?.clickId ?? null,
        httpStatus: 500,
      })
    }
    return { httpStatus: 500, outcome: "error", body: { error: "Internal server error" }, plan }
  }
}

/** Log a rejected request (bad token, unknown network) so it shows up for the admin. */
export async function logRejectedPostback(sp: URLSearchParams, ctx: PostbackContext, httpStatus: number, message: string) {
  await writePostbackLog({
    source: ctx.source + (ctx.networkSlug ? `:${ctx.networkSlug}` : ""),
    query: redactSecrets(sp) || null,
    ip: ctx.callerIp ?? null,
    outcome: httpStatus === 401 || httpStatus === 403 ? "auth-failed" : "invalid",
    matchedBy: null,
    message,
    conversionId: null,
    affiliateId: null,
    clickId: null,
    httpStatus,
  })
}
