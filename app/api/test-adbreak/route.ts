import { NextResponse } from "next/server"
import { isAdminRequest } from "@/lib/cron-auth"

export async function GET() {
  // Admin only.
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const placementIdentifier = process.env.ADBREAK_PLACEMENT_IDENTIFIER
  const publisherKey = process.env.ADBREAK_PUBLISHER_KEY

  console.log("[v0] AdBreak credentials check:")
  console.log("[v0] Placement ID:", placementIdentifier ? `${placementIdentifier.slice(0, 5)}...` : "NOT SET")
  console.log("[v0] Publisher Key:", publisherKey ? `${publisherKey.slice(0, 5)}...` : "NOT SET")

  if (!placementIdentifier || !publisherKey) {
    return NextResponse.json({ 
      error: "Missing credentials",
      hasPlacementId: !!placementIdentifier,
      hasPublisherKey: !!publisherKey
    }, { status: 400 })
  }

  // Try the API call
  const url = `https://api.adbreakmedia.com/api/offers/static?placementIdentifier=${placementIdentifier}&publisherKey=${publisherKey}`
  
  console.log("[v0] Calling URL:", url.replace(publisherKey, "***"))

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        "Accept": "application/json",
      },
    })

    const text = await response.text()
    console.log("[v0] Response status:", response.status)
    console.log("[v0] Response text (first 500 chars):", text.slice(0, 500))

    // Try to parse as JSON
    try {
      const data = JSON.parse(text)
      return NextResponse.json({
        success: response.ok,
        status: response.status,
        data,
        offersCount: data.offers?.length || 0
      })
    } catch {
      return NextResponse.json({
        success: false,
        status: response.status,
        rawResponse: text.slice(0, 1000)
      })
    }
  } catch (error) {
    return NextResponse.json({
      error: "Fetch failed",
      message: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}
