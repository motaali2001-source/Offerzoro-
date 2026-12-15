"use server"

import { findBlock as findTrafficBlock } from "@/lib/fraud/blocks"
import { db } from "@/lib/db"
import { getRequestSession } from '@/lib/session'
import { isLiveOffer } from "@/lib/live-offers"
import { offerwall, offerwallClick, offer, affiliate } from "@/lib/db/schema"
import { eq, desc, and, sql } from "drizzle-orm"
import { after } from "next/server"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { syncOffersSoonIfDue } from "@/lib/networks/auto-sync"
import { nanoid } from "nanoid"
import { getDefaultPublisherCutPercent } from "@/lib/settings"
import { money4, publisherPayout, wallPoints } from "@/lib/payout-rules"
import { buildOfferTrackingUrl } from "@/lib/offerwall-url"
import { newOfferwallClickId, parseUserAgent } from "@/lib/tracking"
import { findBlock, getActiveBoost, getOfferRules } from "@/lib/offerwall-admin/store"
import { deliverOfferwallPostback } from "@/lib/offerwall-postback"
import { getWallRules, wallReview, publisherCanGoLive } from '@/lib/ops/wall-rules'
import { ensureOpsSchema } from '@/lib/ops/schema'
import { postbackUrlProblem } from "@/lib/postback/url-guard"


async function getPublisherAffiliateId() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error("Not authenticated")
  
  const [aff] = await db
    .select({ id: affiliate.id })
    .from(affiliate)
    .where(eq(affiliate.email, session.user.email))
    .limit(1)
  
  return aff?.id
}

// Returns ALL offerwalls owned by the current publisher (newest first).
export async function getOfferwalls() {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) return []
  
  return db
    .select()
    .from(offerwall)
    .where(eq(offerwall.affiliateId, affiliateId))
    .orderBy(desc(offerwall.createdAt))
}

// Returns a single offerwall by id, verifying it belongs to the current publisher.
export async function getOfferwallById(id: number) {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) return null
  
  const [wall] = await db
    .select()
    .from(offerwall)
    .where(and(eq(offerwall.id, id), eq(offerwall.affiliateId, affiliateId)))
    .limit(1)
  
  return wall ?? null
}

export async function createOfferwall(data: {
  name: string
  pointsPerDollar: number
  currencyName?: string
  publisherCutPercent?: number
  primaryColor?: string
  theme?: string
}) {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) throw new Error("Publisher profile not found")
  
  // Limits and reward range come from the admin's offerwall rules.
  const rules = await getWallRules()
  const existing = await db
    .select({ id: offerwall.id })
    .from(offerwall)
    .where(eq(offerwall.affiliateId, affiliateId))
  if (existing.length >= rules.maxWalls) {
    throw new Error(`You can create up to ${rules.maxWalls} offerwall${rules.maxWalls === 1 ? "" : "s"}`)
  }
  const rate = Math.round(Number(data.pointsPerDollar) || 0)
  if (rate < rules.minRate || rate > rules.maxRate) {
    throw new Error(`Reward rate must be between ${rules.minRate.toLocaleString("en-US")} and ${rules.maxRate.toLocaleString("en-US")} per $1`)
  }
  
  // Generate unique API key
  const apiKey = `aff_${nanoid(32)}`
  
  const [result] = await db
    .insert(offerwall)
    .values({
      affiliateId,
      name: data.name,
      apiKey,
      pointsPerDollar: data.pointsPerDollar,
      currencyName: (data.currencyName || 'Points').trim() || 'Points',
      publisherCutPercent: Math.min(100, Math.max(0, data.publisherCutPercent ?? 0)).toString(),
      primaryColor: data.primaryColor || '#10b981',
      theme: data.theme || 'dark',
      // Waits for an admin when walls need approval.
      ...(rules.requireApproval ? { isActive: false } : {}),
    })
    .returning()
  if (rules.requireApproval && result?.id) {
    await ensureOpsSchema()
    await db.execute(sql`insert into "offerwall_review" ("offerwall_id", "status") values (${result.id}, 'pending') on conflict do nothing`)
  }
  
  revalidatePath('/publisher/offerwall')
  return result
}

export async function updateOfferwall(id: number, data: {
  name?: string
  pointsPerDollar?: number
  currencyName?: string
  publisherCutPercent?: number
  primaryColor?: string
  theme?: string
  isActive?: boolean
  postbackUrl?: string
}) {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) throw new Error("Publisher profile not found")

  // Admin controls: walls in review or paused by the team stay off, and the
  // reward rate stays inside the admin's range.
  if (data.isActive === true) {
    const review = await wallReview(id)
    if (!publisherCanGoLive(review)) {
      throw new Error(review?.status === "pending" ? "This wall is waiting for approval" : review?.status === "rejected" ? "This wall wasn't approved yet. Make the changes and ask Support to review it again." : "Our team paused this wall. Contact Support to turn it back on.")
    }
  }
  if (data.pointsPerDollar !== undefined) {
    const rules = await getWallRules()
    const rate = Math.round(Number(data.pointsPerDollar) || 0)
    if (rate < rules.minRate || rate > rules.maxRate) {
      throw new Error(`Reward rate must be between ${rules.minRate.toLocaleString("en-US")} and ${rules.maxRate.toLocaleString("en-US")} per $1`)
    }
  }
  
  const { publisherCutPercent, currencyName, postbackUrl, ...rest } = data
  if (postbackUrl !== undefined && postbackUrl.trim()) {
    if (!/^https?:\/\//i.test(postbackUrl.trim())) throw new Error("The postback URL must start with http:// or https://")
    const problem = await postbackUrlProblem(postbackUrl.trim())
    if (problem) throw new Error(problem)
  }
  const [result] = await db
    .update(offerwall)
    .set({
      ...rest,
      ...(currencyName !== undefined
        ? { currencyName: currencyName.trim() || 'Points' }
        : {}),
      ...(publisherCutPercent !== undefined
        ? { publisherCutPercent: Math.min(100, Math.max(0, publisherCutPercent)).toString() }
        : {}),
      ...(postbackUrl !== undefined ? { postbackUrl: postbackUrl.trim() || null } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(offerwall.id, id), eq(offerwall.affiliateId, affiliateId)))
    .returning()
  
  revalidatePath('/publisher/offerwall')
  revalidatePath(`/publisher/offerwall/${id}`)
  return result
}

export async function testOfferwallPostback(id: number) {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) throw new Error("Publisher profile not found")

  const [wall] = await db
    .select()
    .from(offerwall)
    .where(and(eq(offerwall.id, id), eq(offerwall.affiliateId, affiliateId)))
    .limit(1)
  if (!wall) throw new Error("Offerwall not found")
  if (!wall.postbackUrl?.trim()) throw new Error("Save a postback URL before testing")

  const [latestClick] = await db
    .select({ click: offerwallClick, offer: offer })
    .from(offerwallClick)
    .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
    .where(eq(offerwallClick.offerwallId, id))
    .orderBy(desc(offerwallClick.createdAt))
    .limit(1)

  const click = latestClick?.click
  const testUserId = click?.externalUserId || "test_user_123"
  const gross = Number(latestClick?.offer?.payoutAmount || 10)
  const defaultCut = await getDefaultPublisherCutPercent()
  const payout = publisherPayout(gross, latestClick?.offer ?? null, { defaultCut, wallCut: parseFloat(wall.publisherCutPercent?.toString() || '0') })
  const userReward = wallPoints(payout, wall)
  const transactionId = `test_${Date.now()}`

  const { getPublisherSecret, postbackSignature } = await import("@/lib/postback/signing")
  const payoutText = payout.toFixed(4)
  const result = await deliverOfferwallPostback(wall.postbackUrl, {
    click_id: click?.clickId || "test_click_123",
    offer_id: latestClick?.offer?.id || 0,
    offer_name: latestClick?.offer?.name || "Test Offer",
    user_id: testUserId,
    user_reward: userReward,
    points: userReward,
    currency: wall.currencyName || "Points",
    payout: payoutText,
    status: "test",
    txn_id: transactionId,
    transaction_id: transactionId,
    sub1: click?.subId1 || "test_sub1",
    sub2: click?.subId2 || "test_sub2",
    sub3: click?.subId3 || "test_sub3",
    sub4: click?.subId4 || "test_sub4",
    sub5: click?.subId5 || "test_sub5",
    subid: click?.subId1 || "test_sub1",
    event_id: "",
    event_name: "",
    country: click?.country || "US",
    ip: click?.ipAddress || "203.0.113.10",
    conversion_id: 0,
    timestamp: Math.floor(Date.now() / 1000),
    signature: postbackSignature(testUserId, payoutText, transactionId, await getPublisherSecret(affiliateId)),
  })

  return {
    ...result,
    parameters: {
      click_id: click?.clickId || "test_click_123",
      offer_id: latestClick?.offer?.id || 0,
      offer_name: latestClick?.offer?.name || "Test Offer",
      user_id: testUserId,
      user_reward: userReward,
      points: userReward,
      currency: wall.currencyName || "Points",
      payout: payout.toFixed(2),
      status: "test",
      txn_id: transactionId,
      sub1: click?.subId1 || "test_sub1",
      sub2: click?.subId2 || "test_sub2",
    },
  }
}

export async function regenerateApiKey(id: number) {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) throw new Error("Publisher profile not found")
  
  const newApiKey = `aff_${nanoid(32)}`
  
  const [result] = await db
    .update(offerwall)
    .set({
      apiKey: newApiKey,
      updatedAt: new Date(),
    })
    .where(and(eq(offerwall.id, id), eq(offerwall.affiliateId, affiliateId)))
    .returning()
  
  revalidatePath('/publisher/offerwall')
  revalidatePath(`/publisher/offerwall/${id}`)
  return result
}

export async function deleteOfferwall(id: number) {
  const affiliateId = await getPublisherAffiliateId()
  if (!affiliateId) throw new Error("Publisher profile not found")
  
  await db
    .delete(offerwall)
    .where(and(eq(offerwall.id, id), eq(offerwall.affiliateId, affiliateId)))
  
  revalidatePath('/publisher/offerwall')
  return { success: true }
}

export async function getOfferwallStats(id: number) {
  const wall = await getOfferwallById(id)
  if (!wall) return null
  
  const clicks = await db
    .select()
    .from(offerwallClick)
    .where(eq(offerwallClick.offerwallId, wall.id))
    .orderBy(desc(offerwallClick.createdAt))
    .limit(50)
  
  return {
    totalImpressions: wall.totalImpressions,
    totalClicks: wall.totalClicks,
    totalConversions: wall.totalConversions,
    recentActivity: clicks,
  }
}

// Public API functions (no auth required, uses API key)
export async function getOfferwallByApiKey(apiKey: string) {
  const [wall] = await db
    .select()
    .from(offerwall)
    .where(and(eq(offerwall.apiKey, apiKey), eq(offerwall.isActive, true)))
    .limit(1)
  
  return wall
}

// Every wall shows the same live offers (then filters them per wall and
// country), so the list is kept in memory for a minute instead of being
// read from the database on every wall open. Admin changes show within a minute.
let liveOffersCache: { at: number; rows: Promise<LiveOfferRow[]> } | null = null
type LiveOfferRow = Awaited<ReturnType<typeof loadLiveOffers>>[number]
function loadLiveOffers() {
  return db
    .select({
      id: offer.id,
      name: offer.name,
      description: offer.description,
      image: offer.image,
      category: offer.category,
      payoutAmount: offer.payoutAmount,
      publisherCutPercent: offer.publisherCutPercent,
      countries: offer.countries,
      devices: offer.devices,
      epc: offer.epc,
      popularity: offer.popularity,
      conversionEvents: offer.conversionEvents,
    })
    .from(offer)
    .where(and(eq(offer.status, 'active'), isLiveOffer))
    .orderBy(desc(offer.popularity))
}
function liveOffersForWalls(): Promise<LiveOfferRow[]> {
  if (!liveOffersCache || Date.now() - liveOffersCache.at > 60_000) {
    const rows = loadLiveOffers()
    liveOffersCache = { at: Date.now(), rows }
    rows.catch(() => { liveOffersCache = null })
  }
  return liveOffersCache.rows
}

export async function getOfferwallOffers(apiKey: string, country?: string) {
  const wall = await getOfferwallByApiKey(apiKey)
  if (!wall) return { error: "Invalid API key", offers: [] }
  // Keep network offers fresh: a sync runs after this answer if the last one is over 30 minutes old.
  syncOffersSoonIfDue()

  // Everything below only needs the wall, so it is fetched side by side.
  const [[aff], allOffers, rules, boost, defaultCut] = await Promise.all([
    db.select({ id: affiliate.id }).from(affiliate).where(eq(affiliate.id, wall.affiliateId)).limit(1),
    liveOffersForWalls(),
    getOfferRules(wall.id),
    getActiveBoost(wall.id),
    getDefaultPublisherCutPercent(),
  ])

  if (!aff) return { error: "Publisher not found", offers: [] }

  // Geo-filtering: when we can detect the visitor's country, show offers that
  // target that country PLUS offers with no country targeting (global offers).
  // If we cannot detect a country (e.g. missing geo header in an embed/preview),
  // fall back to showing all active offers rather than hiding everything.
  const visitorCountry = (country || '').toUpperCase().trim()
  // Admin offer rules: hidden offers never show; featured ones go first.
  const visibleOffers = rules.hidden.size ? allOffers.filter((o) => !rules.hidden.has(o.id)) : allOffers
  const offers = visitorCountry
    ? visibleOffers.filter(o => {
        const list = Array.isArray(o.countries) ? (o.countries as string[]) : []
        if (list.length === 0) return true // global / untargeted offer
        return list.some(c => {
          const code = (c || '').toUpperCase().trim()
          return code === visitorCountry || code === 'ALL' || code === 'WW'
        })
      })
    : visibleOffers

  // Points the end user earns must match the conversion postback exactly:
  //   net    = gross * (1 - resolvedCut/100)     (offer cut, else platform default)
  //   points = round(net * (userPayoutPercent/100) * pointsPerDollar)
  const userPayoutPercent = parseFloat(wall.userPayoutPercent?.toString() || '100')

  // A running points boost (e.g. 2x weekend) multiplies what users earn.
  const multiplier = boost?.multiplier ?? 1
  // Same function that credits the conversion (lib/payout-rules), including
  // this wall's extra cut, so the points shown are the points given.
  const wallCut = parseFloat(wall.publisherCutPercent?.toString() || '0')
  const netFor = (gross: number, o: { payoutAmount: string; publisherCutPercent: string | null }) =>
    publisherPayout(gross, o, { defaultCut, wallCut })
  const grossToPoints = (gross: number, o: { payoutAmount: string; publisherCutPercent: string | null }) =>
    wallPoints(netFor(gross, o), { userPayoutPercent, pointsPerDollar: wall.pointsPerDollar }, multiplier)

  // Convert payout to points (offer total + each conversion step)
  const offersWithPoints = offers.map(o => {
    const rawEvents = Array.isArray(o.conversionEvents)
      ? (o.conversionEvents as Array<{ id?: string; action?: string; payout?: number }>)
      : []

    const totalPoints = grossToPoints(parseFloat(o.payoutAmount || '0'), o)

    // Build step list. If the offer defines conversion events, use them; otherwise
    // synthesize a single completion step worth the full points so the user always
    // sees how to earn.
    let events: { id?: string; action?: string; points: number }[]
    if (rawEvents.length > 0) {
      events = rawEvents.map((e, idx) => ({
        id: e.id || `step-${idx}`,
        action: e.action || `Step ${idx + 1}`,
        points: grossToPoints(Number(e.payout || 0), o),
      }))
    } else {
      events = [{ id: 'complete', action: 'Complete the offer', points: totalPoints }]
    }

    // This list is public (it feeds the wall), so it carries only what the
    // wall shows: the publisher's payout, never OfferZoro's gross or margin.
    const { publisherCutPercent: _margin, payoutAmount: grossText, epc: grossEpc, ...shown } = o
    const gross = parseFloat(grossText || '0')
    const net = netFor(gross, o)
    return {
      ...shown,
      payoutAmount: money4(net),
      epc: grossEpc === null ? null : money4(gross > 0 ? (parseFloat(String(grossEpc)) || 0) * (net / gross) : 0),
      points: totalPoints,
      featured: rules.featured.has(o.id),
      conversionEvents: events,
    }
  })
  // Featured first; the rest keep their order.
  offersWithPoints.sort((a, b) => Number(b.featured) - Number(a.featured))

  // Count the impression after the response is sent, so users don't wait for it.
  after(() =>
    db
      .update(offerwall)
      .set({ totalImpressions: sql`${offerwall.totalImpressions} + 1` })
      .where(eq(offerwall.id, wall.id))
      .catch((error) => console.error("[offerwall] impression count failed:", error)),
  )
  
  return { 
    offers: offersWithPoints, 
    config: {
      name: wall.name,
      primaryColor: wall.primaryColor,
      theme: wall.theme,
      pointsPerDollar: wall.pointsPerDollar,
      userPayoutPercent,
      currencyName: wall.currencyName,
      country: visitorCountry || null,
      boost: boost ? { multiplier: boost.multiplier, label: boost.label, endsAt: boost.endsAt } : null,
    }
  }
}

// Get user balance and stats for offerwall
export async function getOfferwallUserBalance(apiKey: string, externalUserId: string) {
  const status = await getUserRewardStatus(apiKey, externalUserId)
  if ('error' in status && status.error) return { error: status.error }
  return {
    balance: status.totalPoints,
    pending: status.pendingPoints,
    completedOffers: status.completedOffers,
    pendingOffers: status.pendingOffers,
    recentActivity: status.rewards.slice(0, 10).map((r) => ({
      offerId: r.offerId,
      points: r.pointsAwarded,
      status: r.status,
      createdAt: r.createdAt,
    })),
  }
}

export async function trackOfferwallClick(
  apiKey: string, 
  offerId: number, 
  externalUserId: string, 
  ipAddress?: string,
  tracking?: {
    userAgent?: string
    country?: string
    city?: string
    device?: string
    browser?: string
    os?: string
    referrer?: string
    sub1?: string
    sub2?: string
    sub3?: string
    sub4?: string
    sub5?: string
  }
) {
  const wall = await getOfferwallByApiKey(apiKey)
  if (!wall) return { error: "Invalid API key" }
  
  // Get offer details
  const [offerData] = await db
    .select()
    .from(offer)
    .where(and(eq(offer.id, offerId), eq(offer.status, 'active'), isLiveOffer))
    .limit(1)
  
  if (!offerData) return { error: "Offer not found" }

  // Blocked by an admin (this wall or every wall): no click, no reward.
  const block = await findBlock(wall.id, externalUserId, ipAddress)
  if (block) return { error: "This offer isn't available right now" }
  // Blocked by Fraud → Blocks (IP, sub ID, or this publisher on this offer).
  if (await findTrafficBlock({ affiliateId: wall.affiliateId, offerId, ip: ipAddress, subId: tracking?.sub1 })) return { error: "This offer isn't available right now" }
  const rules = await getOfferRules(wall.id)
  if (rules.hidden.has(offerId)) return { error: "Offer not found" }
  
  // Click ID: letters and digits only, so no network can mangle it.
  const clickId = newOfferwallClickId()
  const ua = parseUserAgent(tracking?.userAgent)
  
  // Calculate points using the SAME net-based formula as display + postback:
  //   net = gross * (1 - resolvedCut/100); points = round(net * userPayout% * pointsPerDollar)
  const payoutAmount = parseFloat(offerData.payoutAmount || '0')
  const defaultCut = await getDefaultPublisherCutPercent()
  const netPayout = publisherPayout(payoutAmount, offerData, { defaultCut, wallCut: parseFloat(wall.publisherCutPercent?.toString() || '0') })
  const boost = await getActiveBoost(wall.id)
  const points = wallPoints(netPayout, wall, boost?.multiplier ?? 1)
  
  // Record click in offerwall_click table with full tracking data
  await db.insert(offerwallClick).values({
    offerwallId: wall.id,
    offerId,
    externalUserId,
    ipAddress,
    clickId,
    status: 'clicked',
    pointsAwarded: points,
    userAgent: tracking?.userAgent,
    country: tracking?.country,
    city: tracking?.city,
    device: tracking?.device || ua.device,
    browser: tracking?.browser || ua.browser,
    os: tracking?.os || ua.os,
    referrer: tracking?.referrer,
    subId1: tracking?.sub1,
    subId2: tracking?.sub2,
    subId3: tracking?.sub3,
    subId4: tracking?.sub4,
    subId5: tracking?.sub5,
  })
  
  // Update offerwall stats
  await db
    .update(offerwall)
    .set({ totalClicks: sql`${offerwall.totalClicks} + 1` })
    .where(eq(offerwall.id, wall.id))

  // Update affiliate totalClicks counter for dashboard metrics
  await db
    .update(affiliate)
    .set({ totalClicks: sql`${affiliate.totalClicks} + 1` })
    .where(eq(affiliate.id, wall.affiliateId))
  
  // Build the real outbound tracking URL (server-side only).
  const trackingUrl = buildOfferTrackingUrl(offerData, wall, externalUserId, clickId)
  
  return { 
    success: true, 
    trackingUrl, 
    clickId,
    offerId,
    points,
    payout: payoutAmount,
    externalUserId,
  }
}

/**
 * A user's rewards on one offerwall, from the conversions themselves, so it
 * always matches the reward postbacks the publisher received:
 *  - credited: approved (the "confirmed" postback was sent)
 *  - pending:  completed, waiting for approval (nothing sent yet)
 *  - reversed: rejected or taken back (a "rejected" postback if it had been credited)
 *  - started:  opened but not completed yet
 */
export type RewardState = 'credited' | 'pending' | 'reversed' | 'started'

export async function getUserRewardStatus(apiKey: string, externalUserId: string) {
  const wall = await getOfferwallByApiKey(apiKey)
  if (!wall) return { error: "Invalid API key", rewards: [], totalPoints: 0, pendingPoints: 0, pendingOffers: 0, completedOffers: 0 }

  const res = await db.execute(sql`
    select w."id", w."offerId", w."createdAt", w."convertedAt", w."pointsAwarded",
      o."name" as "offerName", o."image" as "offerImage",
      coalesce(sum(case when c.status = 'approved' then c."userReward"::numeric end), 0) as credited,
      coalesce(sum(case when c.status = 'pending' then c."userReward"::numeric end), 0) as pending,
      coalesce(sum(case when c.status in ('rejected', 'chargeback') then c."userReward"::numeric end), 0) as reversed,
      count(c.id) filter (where c.status = 'approved')::int as n_approved,
      count(c.id) filter (where c.status = 'pending')::int as n_pending,
      count(c.id)::int as n_all
    from "offerwall_click" w
    join "offer" o on o."id" = w."offerId"
    left join "conversion" c on c."clickId" = w."clickId"
    where w."offerwallId" = ${wall.id} and w."externalUserId" = ${externalUserId}
    group by w."id", o."name", o."image"
    order by w."createdAt" desc
    limit 200
  `)
  const num = (v: unknown) => Math.round(Number(v ?? 0) || 0)
  // Raw rows give "timestamp without time zone" as text; it is UTC (as drizzle reads it).
  const when = (v: unknown): Date | null => {
    if (!v) return null
    if (v instanceof Date) return v
    const t = String(v)
    return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t.replace(" ", "T")}Z`)
  }
  const rewards = (res.rows as Record<string, unknown>[]).map((r) => {
    const nAll = Number(r.n_all), nApproved = Number(r.n_approved), nPending = Number(r.n_pending)
    const state: RewardState = nApproved > 0 ? 'credited' : nPending > 0 ? 'pending' : nAll > 0 ? 'reversed' : 'started'
    const points = state === 'credited' ? num(r.credited) : state === 'pending' ? num(r.pending) : state === 'reversed' ? num(r.reversed) : num(r.pointsAwarded)
    return {
      id: Number(r.id),
      offerId: Number(r.offerId),
      status: state,
      pointsAwarded: points,
      /** Points of further steps of the same offer still waiting for approval. */
      pendingPoints: state === 'credited' ? num(r.pending) : 0,
      createdAt: when(r.createdAt) as Date,
      convertedAt: when(r.convertedAt),
      offerName: String(r.offerName ?? ''),
      offerImage: (r.offerImage as string | null) ?? null,
    }
  })
  return {
    rewards,
    totalPoints: rewards.reduce((s, r) => s + (r.status === 'credited' ? r.pointsAwarded : 0), 0),
    pendingPoints: rewards.reduce((s, r) => s + (r.status === 'pending' ? r.pointsAwarded : r.pendingPoints), 0),
    pendingOffers: rewards.filter((r) => r.status === 'pending').length,
    completedOffers: rewards.filter((r) => r.status === 'credited').length,
  }
}
