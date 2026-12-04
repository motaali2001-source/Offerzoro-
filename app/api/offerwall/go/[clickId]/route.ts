import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { offer, offerwallClick, offerwall } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { buildOfferTrackingUrl } from "@/lib/offerwall-url"

// Server-side redirect that hides the real tracking/destination URL.
// The widget opens /api/offerwall/go/{clickId}; we look up the click,
// rebuild the outbound URL on the server, and 302 the user to it.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ clickId: string }> },
) {
  try {
    const { clickId } = await params

    const [record] = await db
      .select({
        click: offerwallClick,
        wall: offerwall,
        offer: offer,
      })
      .from(offerwallClick)
      .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
      .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
      .where(eq(offerwallClick.clickId, clickId))
      .limit(1)

    if (!record) {
      return NextResponse.json({ error: "Click not found" }, { status: 404 })
    }

    const destination = buildOfferTrackingUrl(
      record.offer,
      record.wall,
      record.click.externalUserId,
      clickId,
    )

    return NextResponse.redirect(destination, { status: 302 })
  } catch (error) {
    console.error("Offerwall redirect error:", error)
    return NextResponse.json({ error: "Redirect failed" }, { status: 500 })
  }
}
