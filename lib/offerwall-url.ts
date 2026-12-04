// Builds the real outbound tracking URL for an offerwall click.
// Kept server-side only so the destination/affiliate URL is never exposed
// to the browser — the widget only ever sees an internal redirect endpoint.

import { buildOutboundUrl } from "@/lib/tracking"

type OfferLike = {
  id: number
  url: string
  externalSource: string | null
  externalId: string | null
}

type WallLike = {
  id: number
  affiliateId: number
}

export function buildOfferTrackingUrl(
  offerData: OfferLike,
  wall: WallLike,
  externalUserId: string,
  clickId: string,
): string {
  // AdBreakMedia offers use AdBreak's click API:
  //   userId -> [YOUR_USER_ID] = our affiliate (publisher) id
  //   sub1   -> [SUB1]         = our click ID  → links the exact click
  //   sub2   -> [SUB2]         = the end user  → who converted
  if (offerData.externalSource === "adbreak" && offerData.externalId) {
    const placementId = process.env.ADBREAK_PLACEMENT_IDENTIFIER
    const params = new URLSearchParams({
      offerId: offerData.externalId,
      userId: wall.affiliateId.toString(),
      sub1: clickId,
      sub2: externalUserId,
    })
    if (placementId) params.set("placementIdentifier", placementId)
    return `https://api.adbreakmedia.com/api/offers/click?${params.toString()}`
  }

  // Every other offer: the same builder as tracking links. Our click ID goes
  // in click_id, sub1 and every template slot; the end user in sub2. The
  // network's own aff_id / offer_id are never overwritten or duplicated.
  return buildOutboundUrl(offerData.url, {
    clickId,
    endUserId: externalUserId,
    source: offerData.externalSource,
  })
}
