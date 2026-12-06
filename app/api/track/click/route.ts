import { db } from '@/lib/db'
import { isLiveOffer } from '@/lib/live-offers'
import { click, offer, affiliate, affiliateOffer } from '@/lib/db/schema'
import { eq, and, or, sql } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { detectVisitorCountry } from '@/lib/geo'
import { kickOutboundQueue } from '@/lib/postback/outbound'
import { ensureNumericPublisherIds } from '@/lib/db/ensure-schema'
import {
  buildOutboundUrl,
  newClickId,
  parseUserAgent,
  readPublisherClickId,
  readPublisherSubs,
  requestIp,
} from '@/lib/tracking'

export const dynamic = 'force-dynamic'

/**
 * Publisher tracking link:
 *   /api/track/click?aff_id=122&offer_id=12&click_id={your_click}&sub1=..&sub5=..
 *
 * Records the click (our click ID, the publisher's click ID, sub IDs 1-5,
 * IP, device, country) and sends the visitor to the offer with our click ID
 * in every slot the network can echo back. When the network fires its
 * postback, that click ID finds this click, and from it the publisher, their
 * click ID and their sub IDs.
 */
export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const affId = (sp.get('aff_id') || sp.get('aff') || '').trim()
    const offerId = Number.parseInt(sp.get('offer_id') || sp.get('offer') || '', 10)

    if (!affId || !Number.isFinite(offerId)) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 })
    }

    // Publisher ID: the account number. Links shared before the switch carry
    // an old "AFF-..." code, which still works.
    await ensureNumericPublisherIds()
    const code = affId.toUpperCase()
    const numeric = /^\d{1,9}$/.test(affId) ? Number(affId) : null
    const candidates = await db
      .select()
      .from(affiliate)
      .where(
        numeric !== null
          ? or(eq(affiliate.id, numeric), eq(affiliate.visibleAffId, affId))
          : or(eq(affiliate.legacyAffId, code), eq(affiliate.visibleAffId, code)),
      )
      .limit(2)
    const affiliateData =
      numeric !== null ? candidates.find((a) => a.id === numeric) ?? candidates[0] : candidates[0]
    if (!affiliateData) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 400 })
    }
    if (affiliateData.status !== 'active') {
      return NextResponse.json({ error: 'Affiliate account not active' }, { status: 400 })
    }

    const [assignment] = await db
      .select({ offer })
      .from(affiliateOffer)
      .innerJoin(offer, eq(affiliateOffer.offerId, offer.id))
      .where(
        and(
          eq(affiliateOffer.affiliateId, affiliateData.id),
          eq(offer.id, offerId),
          eq(affiliateOffer.status, 'active'),
          eq(offer.status, 'active'),
          isLiveOffer,
        ),
      )
      .limit(1)

    if (!assignment) {
      return NextResponse.json({ error: 'Invalid tracking link' }, { status: 400 })
    }
    const offerData = assignment.offer

    const userAgent = request.headers.get('user-agent') || ''
    const { device, browser, os } = parseUserAgent(userAgent)
    const subs = readPublisherSubs(sp)
    const publisherClickId = readPublisherClickId(sp)
    const country = (await detectVisitorCountry(request)) || null
    const clickId = newClickId()

    await db.insert(click).values({
      userId: offerData.userId,
      affiliateId: affiliateData.id,
      offerId: offerData.id,
      clickId,
      publisherClickId,
      ipAddress: requestIp(request.headers) || 'unknown',
      country,
      userAgent: userAgent || 'unknown',
      device,
      browser,
      os,
      referrer: request.headers.get('referer') || '',
      subId1: subs[0],
      subId2: subs[1],
      subId3: subs[2],
      subId4: subs[3],
      subId5: subs[4],
    })

    await db
      .update(affiliate)
      .set({ totalClicks: sql`${affiliate.totalClicks} + 1` })
      .where(eq(affiliate.id, affiliateData.id))

    const destination = buildOutboundUrl(offerData.url, {
      clickId,
      subs,
      source: offerData.externalSource,
    })

    // Normal traffic also sends any postbacks that are due for a retry.
    kickOutboundQueue()
    return NextResponse.redirect(destination)
  } catch (error) {
    console.error('Click tracking error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
