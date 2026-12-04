import { NextRequest, NextResponse } from "next/server"
import { getOfferwallOffers } from "@/app/actions/offerwall"
import { detectVisitorCountry } from "@/lib/geo"

export async function GET(request: NextRequest) {
  const apiKey = request.nextUrl.searchParams.get("api_key")
  
  if (!apiKey) {
    return NextResponse.json({ error: "API key required" }, { status: 400 })
  }
  
  // Detect visitor country: Vercel/CDN geo headers first, then an IP-based
  // lookup, then an explicit ?country= override for testing.
  const country = await detectVisitorCountry(
    request,
    request.nextUrl.searchParams.get("country"),
  )
  
  const result = await getOfferwallOffers(apiKey, country || undefined)
  
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 404 })
  }
  
  return NextResponse.json(result)
}
