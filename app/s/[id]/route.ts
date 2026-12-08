import { NextRequest, NextResponse } from "next/server"
import { detectVisitorCountry } from "@/lib/geo"
import { kickOutboundQueue } from "@/lib/postback/outbound"
import { choose, deviceFromUserAgent, markSmartClick, smartPicks } from "@/lib/smart-link"
import { blockedClick, findLinkPublisher, recordClick } from "@/lib/track-click"

export const dynamic = "force-dynamic"

/**
 * Smart link: https://offerzoro.com/s/{publisher ID}?sub1=..&click_id=..
 * Sends each visitor to the best-earning live offer for their country and
 * device, and records the click like a tracking link, so conversions,
 * payouts and postbacks work exactly the same.
 * ?fallback=https://... is where to send a visitor no offer fits.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const publisher = await findLinkPublisher(decodeURIComponent(id))
    if (!publisher) return page("This link isn't active.", 404)

    const country = (await detectVisitorCountry(request)) || null
    const device = deviceFromUserAgent(request.headers.get("user-agent"))
    const pick = choose(await smartPicks({ affiliateId: publisher.id, country, device }))
    if (!pick) {
      const fallback = request.nextUrl.searchParams.get("fallback")
      if (fallback && /^https?:\/\//i.test(fallback)) return NextResponse.redirect(fallback)
      return page("There are no offers for your country or device right now. Please check back soon.", 200)
    }

    if (await blockedClick(request, publisher.id, pick.offer.id)) return page("This offer isn't available right now.", 403)

    const { clickId, destination } = await recordClick({ request, publisher, offerData: pick.offer, country })
    await markSmartClick({ clickId, affiliateId: publisher.id, offerId: pick.offer.id, country, device }).catch((error) =>
      console.error("[smart] could not mark smart click:", error),
    )
    kickOutboundQueue()
    return NextResponse.redirect(destination)
  } catch (error) {
    console.error("[smart] smart link error:", error)
    return page("Something went wrong. Please try again in a moment.", 500)
  }
}

function page(message: string, status: number) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>OfferZoro</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#05060A;color:#fff;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}main{max-width:420px;padding:32px;text-align:center}p{color:rgba(255,255,255,.6)}b{display:block;margin-bottom:8px;font-size:20px}</style></head><body><main><b>OfferZoro</b><p>${message}</p></main></body></html>`
  return new NextResponse(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } })
}
