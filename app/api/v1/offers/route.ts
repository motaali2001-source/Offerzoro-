import { NextRequest, NextResponse } from "next/server"
import { getOfferwallOffers } from "@/app/actions/offerwall"
import { detectVisitorCountry } from "@/lib/geo"
import { fitsDevice, readDevice } from "@/lib/offerwall/devices"

export const dynamic = "force-dynamic"

/**
 * Offers API for a publisher's offerwall: every offer their users can do,
 * with the reward already worked out in the wall's own currency.
 *
 *   GET /api/v1/offers?api_key=WALL_KEY&user_id=USER_ID[&country=US][&device=android|ios|desktop][&category=Gaming]
 *
 *   payout_usd  what the publisher earns (after OfferZoro's margin and the wall fee)
 *   points      what the user gets = payout_usd × user share % × points per $1 (× any active boost),
 *               the same number the wall shows and the reward postback sends
 *   click_url   open it on the user's device when they start the offer
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
}

const fail = (status: number, error: string) => NextResponse.json({ success: false, error }, { status, headers: CORS })

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const apiKey = (sp.get("api_key") || "").trim()
  if (!apiKey) return fail(400, "api_key is required: your offerwall's API key (Offerwalls → your wall → Embed)")
  const userId = (sp.get("user_id") || "").trim().slice(0, 128)
  const device = readDevice(sp.get("device"))
  const category = (sp.get("category") || "").trim().toLowerCase()

  const country = await detectVisitorCountry(request, sp.get("country"))
  const result = await getOfferwallOffers(apiKey, country || undefined)
  if ("error" in result && result.error) {
    return fail(result.error === "Invalid API key" ? 401 : 404, result.error === "Invalid API key" ? "Invalid api_key, or the offerwall is paused" : result.error)
  }
  const { offers, config } = result as Exclude<typeof result, { error: string }>
  if (!config) return fail(404, "Offerwall not found")

  const origin = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin).replace(/\/+$/, "")
  const wallCfg = config as typeof config & { userPayoutPercent?: number }
  const share = wallCfg.userPayoutPercent ?? null
  const rate = config.pointsPerDollar
  const multiplier = config.boost?.multiplier ?? 1
  const clickBase = `${origin}/api/v1/click?api_key=${encodeURIComponent(apiKey)}`
  const userPart = userId ? encodeURIComponent(userId) : "{user_id}"

  const list = offers
    .filter((o) => fitsDevice(o.devices, device))
    .filter((o) => !category || String(o.category || "").toLowerCase() === category)
    .map((o) => {
      const payout = Number(o.payoutAmount) || 0
      return {
        id: o.id,
        name: o.name,
        description: o.description ?? "",
        image: o.image ?? null,
        category: o.category,
        countries: Array.isArray(o.countries) ? o.countries : [],
        devices: Array.isArray(o.devices) ? o.devices : [],
        payout_usd: Math.round(payout * 10000) / 10000,
        points: o.points,
        featured: !!o.featured,
        steps: (o.conversionEvents as { id?: string; action?: string; points: number }[]).map((e) => ({
          id: String(e.id ?? ""),
          name: e.action ?? "",
          points: e.points,
        })),
        click_url: `${clickBase}&offer_id=${o.id}&user_id=${userPart}`,
      }
    })

  return NextResponse.json(
    {
      success: true,
      wall: {
        name: config.name,
        currency: config.currencyName || "Points",
        points_per_dollar: rate,
        user_share_percent: share,
        /** Points a user gets for each $1 you earn: points_per_dollar × user_share_percent ÷ 100 (× boost). */
        user_points_per_dollar: share === null ? null : Math.round(rate * (share / 100) * multiplier * 100) / 100,
        boost: config.boost,
      },
      country: config.country,
      device,
      count: list.length,
      offers: list,
    },
    { headers: { ...CORS, "Cache-Control": "private, no-store" } },
  )
}
