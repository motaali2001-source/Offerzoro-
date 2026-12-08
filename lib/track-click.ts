import type { NextRequest } from "next/server"
import { eq, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliate, click, offer } from "@/lib/db/schema"
import { ensureNumericPublisherIds } from "@/lib/db/ensure-schema"
import { buildOutboundUrl, newClickId, parseUserAgent, readPublisherClickId, readPublisherSubs, requestIp } from "@/lib/tracking"
import { findBlock } from "@/lib/fraud/blocks"

// One way to record a click and build where the visitor goes, shared by the
// offer tracking link (/api/track/click) and the smart link (/s/{id}).

export type AffiliateRow = typeof affiliate.$inferSelect
export type OfferRow = typeof offer.$inferSelect

/**
 * An active publisher by the ID in their link: the account number, or an
 * older "AFF-..." code. Null when unknown or not active.
 */
export async function findLinkPublisher(rawId: string): Promise<AffiliateRow | null> {
  const id = rawId.trim()
  if (!id) return null
  await ensureNumericPublisherIds()
  const code = id.toUpperCase()
  const numeric = /^\d{1,9}$/.test(id) ? Number(id) : null
  const candidates = await db
    .select()
    .from(affiliate)
    .where(
      numeric !== null
        ? or(eq(affiliate.id, numeric), eq(affiliate.visibleAffId, id))
        : or(eq(affiliate.legacyAffId, code), eq(affiliate.visibleAffId, code)),
    )
    .limit(2)
  const found = numeric !== null ? candidates.find((a) => a.id === numeric) ?? candidates[0] : candidates[0]
  return found && found.status === "active" ? found : null
}

/** Is this visitor's traffic blocked for this publisher and offer (Fraud → Blocks)? */
export async function blockedClick(request: NextRequest, publisherId: number, offerId: number) {
  return findBlock({ affiliateId: publisherId, offerId, ip: requestIp(request.headers), subId: readPublisherSubs(request.nextUrl.searchParams)[0] })
}

/**
 * Save the click (our click ID, the publisher's click ID and sub IDs, IP,
 * device, country) and return where to send the visitor: the offer with our
 * click ID in every slot the network can echo back.
 */
export async function recordClick(opts: {
  request: NextRequest
  publisher: AffiliateRow
  offerData: OfferRow
  country: string | null
}): Promise<{ clickId: string; destination: string }> {
  const { request, publisher, offerData, country } = opts
  const sp = request.nextUrl.searchParams
  const userAgent = request.headers.get("user-agent") || ""
  const { device, browser, os } = parseUserAgent(userAgent)
  const subs = readPublisherSubs(sp)
  const clickId = newClickId()

  await db.insert(click).values({
    userId: offerData.userId,
    affiliateId: publisher.id,
    offerId: offerData.id,
    clickId,
    publisherClickId: readPublisherClickId(sp),
    ipAddress: requestIp(request.headers) || "unknown",
    country,
    userAgent: userAgent || "unknown",
    device,
    browser,
    os,
    referrer: request.headers.get("referer") || "",
    subId1: subs[0],
    subId2: subs[1],
    subId3: subs[2],
    subId4: subs[3],
    subId5: subs[4],
  })

  await db
    .update(affiliate)
    .set({ totalClicks: sql`${affiliate.totalClicks} + 1` })
    .where(eq(affiliate.id, publisher.id))

  return {
    clickId,
    destination: buildOutboundUrl(offerData.url, { clickId, subs, source: offerData.externalSource }),
  }
}
