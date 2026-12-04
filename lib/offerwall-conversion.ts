import { db } from "@/lib/db"
import { offerwallClick, offerwall, offer, affiliate, conversion } from "@/lib/db/schema"
import { eq, sql } from "drizzle-orm"
import {
  getDefaultPublisherCutPercent,
  safeAmount,
} from "@/lib/settings"
import { deliverOfferwallPostback } from "@/lib/offerwall-postback"
import { deliverPublisherPostback } from "@/lib/publisher-postback"
import { ensureConversionColumns } from "@/lib/db/ensure-schema"
import { cleanParam, lockConversionKey } from "@/lib/postback-utils"
import { logRewardPostback } from "@/lib/offerwall-admin/store"
import { publisherPayout as publisherPayoutFor, wallPoints } from "@/lib/payout-rules"

export type RecordConversionResult =
  | { ok: false; status: number; error: string }
  | { ok: true; alreadyConverted: true }
  | {
      ok: true
      alreadyConverted: false
      pointsAwarded: number
      revenue: string
      payout: string
      currency: string
      externalUserId: string
      offerId: number
      offerName: string
      offerwallId: number
      offerwallName: string | null
      postback: { status: string; response: string }
      publisherPostback: { status: string; response: string; url: string | null }
    }

/**
 * Record a single offerwall conversion for a click, credit the publisher the NET
 * payout, compute the end-user reward points, and fire the outbound reward
 * postback to the page owner. This is the ONE place conversion math lives, so
 * real network postbacks and test-offer auto-conversions can never drift apart.
 *
 * Idempotent: a click that already has a conversion (pending, approved or
 * rejected) is a no-op, so retries never double-credit. All database writes
 * happen in one transaction: either the whole conversion is recorded or none
 * of it is.
 */
export async function recordOfferwallConversion(
  clickId: string,
  opts: { payout?: string | number | null; transactionId?: string | null } = {},
): Promise<RecordConversionResult> {
  // The DB must have every conversion column the schema writes (sub3..sub5
  // were missing in production and failed every insert).
  await ensureConversionColumns()

  // Find the click + its offerwall + the offer (offer row carries the offer-owner userId)
  const [clickRecord] = await db
    .select({
      click: offerwallClick,
      wall: offerwall,
      offerData: offer,
    })
    .from(offerwallClick)
    .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
    .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
    .where(eq(offerwallClick.clickId, clickId))
    .limit(1)

  if (!clickRecord) {
    return { ok: false, status: 404, error: "Click not found" }
  }

  // Gross payout: explicit postback param, else the offer's configured payout.
  // safeAmount keeps a non-numeric value (e.g. an unexpanded "[PAYOUT]" macro)
  // from turning into NaN, which Postgres would store and spread into balances.
  const offerPayout = safeAmount(clickRecord.offerData.payoutAmount, 0)
  const payoutParam = typeof opts.payout === "number" ? opts.payout : cleanParam(opts.payout)
  const grossPayout = safeAmount(payoutParam, offerPayout)
  const transactionId = cleanParam(opts.transactionId)

  // Single source of truth for the platform cut: the offer's own
  // publisherCutPercent, falling back to the platform-wide default.
  const defaultCut = await getDefaultPublisherCutPercent()
  const publisherPayout = publisherPayoutFor(grossPayout, clickRecord.offerData, {
    defaultCut,
    wallCut: safeAmount(clickRecord.wall.publisherCutPercent, 0),
  })

  // End-user reward points, derived from the publisher NET payout:
  //   points = round(net * (userPayoutPercent/100) * pointsPerDollar)
  const userPayoutPercent = parseFloat(clickRecord.wall.userPayoutPercent?.toString() || "100")
  // What the wall promised when they clicked (boost included), if stored.
  const pointsAwarded =
    (clickRecord.click.pointsAwarded ?? 0) > 0
      ? (clickRecord.click.pointsAwarded as number)
      : wallPoints(publisherPayout, { userPayoutPercent, pointsPerDollar: clickRecord.wall.pointsPerDollar })

  // One transaction for every write below, serialized per click so two copies
  // of the same postback can't both pass the duplicate check.
  const conv = await db.transaction(async (tx) => {
    await lockConversionKey(tx, `click:${clickId}`)

    // Idempotency is decided by the conversion table, not the click status:
    // approved/rejected clicks already have a conversion (never credit twice),
    // while a click stranded as "converted" without one (the old code flipped
    // the click before inserting) is recorded now instead of being dropped.
    const [existing] = await tx
      .select({ id: conversion.id })
      .from(conversion)
      .where(eq(conversion.clickId, clickId))
      .limit(1)
    if (existing) return null

    await tx
      .update(offerwallClick)
      .set({ status: "converted", pointsAwarded, convertedAt: new Date() })
      .where(eq(offerwallClick.id, clickRecord.click.id))

    // Increment offerwall conversions
    await tx
      .update(offerwall)
      .set({ totalConversions: sql`${offerwall.totalConversions} + 1` })
      .where(eq(offerwall.id, clickRecord.wall.id))

    // Create the conversion record.
    // - revenue = gross (recognized on the offer owner / admin side)
    // - payout / publisherEarned = publisher NET (what the publisher sees & earns)
    // - userReward = reward points granted to the end user
    // - sub1..sub5/externalUserId carried through from the click for attribution
    // Status 'pending' so admin approval moves funds to available balance.
    const [inserted] = await tx
      .insert(conversion)
      .values({
        userId: clickRecord.offerData.userId,
        affiliateId: clickRecord.wall.affiliateId,
        offerId: clickRecord.click.offerId,
        clickId: clickId,
        revenue: grossPayout.toFixed(4),
        payout: publisherPayout.toFixed(4),
        publisherEarned: publisherPayout.toFixed(4),
        userReward: pointsAwarded.toFixed(2),
        status: "pending",
        ipAddress: clickRecord.click.ipAddress,
        country: clickRecord.click.country,
        externalUserId: clickRecord.click.externalUserId,
        sub1: clickRecord.click.subId1,
        sub2: clickRecord.click.subId2,
        sub3: clickRecord.click.subId3,
        sub4: clickRecord.click.subId4,
        sub5: clickRecord.click.subId5,
        offerName: clickRecord.offerData.name,
        transactionId,
      })
      .returning({ id: conversion.id })

    // Credit the affiliate's PENDING balance with the NET amount.
    await tx
      .update(affiliate)
      .set({
        pendingBalance: sql`COALESCE(${affiliate.pendingBalance}, 0) + ${publisherPayout}`,
        totalEarnings: sql`COALESCE(${affiliate.totalEarnings}, 0) + ${publisherPayout}`,
        totalConversions: sql`${affiliate.totalConversions} + 1`,
      })
      .where(eq(affiliate.id, clickRecord.wall.affiliateId))

    return inserted
  })

  if (!conv) {
    return { ok: true, alreadyConverted: true }
  }

  // The conversion is committed. Notifications below never undo it.

  // Fire the outbound reward postback to the page owner's offerwall endpoint so
  // they can credit their end user the equivalent points.
  const delivery = await deliverOfferwallPostback(clickRecord.wall.postbackUrl, {
    click_id: clickId,
    offer_id: clickRecord.offerData.externalId || clickRecord.click.offerId,
    offer_name: clickRecord.offerData.name,
    user_id: clickRecord.click.externalUserId,
    user_reward: pointsAwarded,
    points: pointsAwarded,
    currency: clickRecord.wall.currencyName || "Points",
    payout: publisherPayout.toFixed(4),
    status: "confirmed",
    txn_id: transactionId || clickId,
    transaction_id: transactionId || clickId,
    sub1: clickRecord.click.subId1 || "",
    sub2: clickRecord.click.subId2 || "",
    sub3: clickRecord.click.subId3 || "",
  })

  if (delivery.status !== "skipped") {
    await logRewardPostback({
      offerwallId: clickRecord.wall.id,
      conversionId: conv.id,
      clickId,
      userId: clickRecord.click.externalUserId,
      url: delivery.url,
      status: delivery.status,
      response: delivery.response,
    })
  }

  // Also notify the affiliate/publisher immediately after a verified conversion.
  // This sends the configured URL with {click_id} and {payout} resolved.
  // deliverPublisherPostback records its own delivery status on the row.
  let publisherDelivery: { status: string; url: string | null; response: string }
  try {
    publisherDelivery = await deliverPublisherPostback(conv.id)
  } catch (error) {
    console.error("Publisher postback error:", error)
    publisherDelivery = { status: "failed", url: null, response: "Delivery error" }
  }

  return {
    ok: true,
    alreadyConverted: false,
    pointsAwarded,
    revenue: grossPayout.toFixed(4),
    payout: publisherPayout.toFixed(4),
    currency: clickRecord.wall.currencyName || "Points",
    externalUserId: clickRecord.click.externalUserId,
    offerId: clickRecord.click.offerId,
    offerName: clickRecord.offerData.name,
    offerwallId: clickRecord.wall.id,
    offerwallName: clickRecord.wall.name,
    postback: { status: delivery.status, response: delivery.response },
    publisherPostback: { status: publisherDelivery.status, response: publisherDelivery.response, url: publisherDelivery.url },
  }
}
