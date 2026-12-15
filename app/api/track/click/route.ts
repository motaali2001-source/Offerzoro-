import { syncOffersSoonIfDue } from "@/lib/networks/auto-sync"
import { db } from '@/lib/db'
import { isLiveOffer } from '@/lib/live-offers'
import { offer, affiliateOffer } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { detectVisitorCountry } from '@/lib/geo'
import { kickOutboundQueue } from '@/lib/postback/outbound'
import { blockedClick, findLinkPublisher, recordClick } from '@/lib/track-click'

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
  syncOffersSoonIfDue()
  try {
    const sp = request.nextUrl.searchParams
    const affId = (sp.get('aff_id') || sp.get('aff') || '').trim()
    const offerId = Number.parseInt(sp.get('offer_id') || sp.get('offer') || '', 10)

    if (!affId || !Number.isFinite(offerId)) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 })
    }

    // Publisher ID: the account number. Links shared before the switch carry
    // an old "AFF-..." code, which still works.
    const publisher = await findLinkPublisher(affId)
    if (!publisher) {
      return NextResponse.json({ error: 'Affiliate not found or not active' }, { status: 400 })
    }

    const [assignment] = await db
      .select({ offer })
      .from(affiliateOffer)
      .innerJoin(offer, eq(affiliateOffer.offerId, offer.id))
      .where(
        and(
          eq(affiliateOffer.affiliateId, publisher.id),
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

    // Blocked IP, sub ID or publisher-on-offer: no click is recorded.
    if (await blockedClick(request, publisher.id, offerId)) {
      return new NextResponse(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>OfferZoro</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#05060A;color:#fff;font:16px/1.5 system-ui,sans-serif"><main style="max-width:420px;padding:32px;text-align:center"><b style="display:block;margin-bottom:8px;font-size:20px">OfferZoro</b><p style="color:rgba(255,255,255,.6)">This offer isn\'t available right now.</p></main></body></html>',
        { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
      )
    }

    const country = (await detectVisitorCountry(request)) || null
    const { destination } = await recordClick({ request, publisher, offerData: assignment.offer, country })

    // Normal traffic also sends any postbacks that are due for a retry.
    kickOutboundQueue()
    return NextResponse.redirect(destination)
  } catch (error) {
    console.error('Click tracking error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
