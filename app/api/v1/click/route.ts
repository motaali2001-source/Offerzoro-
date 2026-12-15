import { NextRequest, NextResponse } from "next/server"
import { trackOfferwallClick } from "@/app/actions/offerwall"
import { detectVisitorCountry } from "@/lib/geo"
import { requestIp } from "@/lib/tracking"
import { kickOutboundQueue } from "@/lib/postback/outbound"

export const dynamic = "force-dynamic"

/**
 * Start an offer from the Offers API: open this on the user's own device
 * (browser or WebView). OfferZoro records the click with their IP and device,
 * then sends them on to the offer.
 *
 *   GET /api/v1/click?api_key=WALL_KEY&offer_id=123&user_id=USER_ID[&sub1..sub5]
 */
function page(status: number, title: string, text: string) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0F1222;color:#E9EAF2;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:360px;padding:24px;text-align:center}h1{font-size:20px;margin:0 0 8px}p{color:#A3A8BF;font-size:15px;line-height:1.5;margin:0}</style>
</head><body><main><h1>${title}</h1><p>${text}</p></main></body></html>`
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const apiKey = (sp.get("api_key") || "").trim()
  const offerId = Number(sp.get("offer_id"))
  const userId = (sp.get("user_id") || "").trim().slice(0, 128)
  if (!apiKey || !Number.isInteger(offerId) || offerId <= 0) return page(400, "Link incomplete", "This offer link is missing its offerwall key or offer.")
  if (!userId || /^\{.*\}$/.test(userId)) return page(400, "Link incomplete", "This offer link has no user ID. Open the offer from the app again.")

  const sub = (k: string) => (sp.get(k) || "").trim().slice(0, 255) || undefined
  const result = await trackOfferwallClick(apiKey, offerId, userId, requestIp(request.headers) ?? undefined, {
    userAgent: request.headers.get("user-agent") || undefined,
    country: (await detectVisitorCountry(request, null)) || undefined,
    referrer: request.headers.get("referer") || undefined,
    sub1: sub("sub1"),
    sub2: sub("sub2"),
    sub3: sub("sub3"),
    sub4: sub("sub4"),
    sub5: sub("sub5"),
  })
  if ("error" in result && result.error) {
    return page(result.error === "Invalid API key" ? 401 : 404, "Offer not available", "This offer isn't available right now. Go back and pick another one.")
  }
  kickOutboundQueue()
  return NextResponse.redirect((result as { trackingUrl: string }).trackingUrl, { status: 302, headers: { "Cache-Control": "no-store" } })
}
