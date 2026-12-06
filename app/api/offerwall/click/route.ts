import { NextRequest, NextResponse } from "next/server"
import { trackOfferwallClick } from "@/app/actions/offerwall"
import { db } from "@/lib/db"
import { offer, offerwallClick, offerwall } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { detectVisitorCountry } from "@/lib/geo"
import { buildOfferTrackingUrl } from "@/lib/offerwall-url"
import { recordOfferwallConversion } from "@/lib/offerwall-conversion"
import { kickOutboundQueue } from "@/lib/postback/outbound"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { api_key, offer_id, user_id } = body
    
    if (!api_key) {
      return NextResponse.json({ error: "API key required" }, { status: 400 })
    }
    
    if (!offer_id) {
      return NextResponse.json({ error: "Offer ID required" }, { status: 400 })
    }
    
    if (!user_id) {
      return NextResponse.json({ error: "User ID required" }, { status: 400 })
    }
    
    // Get IP address from headers
    const forwarded = request.headers.get("x-forwarded-for")
    const ipAddress = forwarded ? forwarded.split(",")[0].trim() : request.headers.get("x-real-ip") || "unknown"
    
    // Get user agent for device info
    const userAgent = request.headers.get("user-agent") || "unknown"
    
    // Detect visitor country: CDN geo headers first, then IP-based lookup,
    // then an explicit body.country override.
    const country = (await detectVisitorCountry(request, body.country)) || undefined
    
    const result = await trackOfferwallClick(
      api_key, 
      Number(offer_id), 
      user_id, 
      ipAddress,
      {
        userAgent,
        country,
        device: body.device,
        browser: body.browser,
        os: body.os,
        referrer: body.referrer,
        sub1: body.sub1,
        sub2: body.sub2,
        sub3: body.sub3,
        sub4: body.sub4,
        sub5: body.sub5,
      }
    )
    
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }
    
    // Check if this is a test offer - auto-trigger postback
    const [offerData] = await db
      .select()
      .from(offer)
      .where(eq(offer.id, Number(offer_id)))
      .limit(1)
    
    let autoConverted = false
    let pointsEarned = 0
    
    if (offerData && offerData.name.includes('Test Offer') && result.clickId) {
      // Auto-convert test offers through the SAME shared path a real network
      // postback uses, so the math, crediting, attribution, and outbound
      // postback are identical (no legacy double-cut, no MAX(id)+1 race).
      try {
        const conv = await recordOfferwallConversion(result.clickId)
        if (conv.ok && !conv.alreadyConverted) {
          autoConverted = true
          pointsEarned = conv.pointsAwarded
        }
      } catch (postbackError) {
        console.error("Auto postback error:", postbackError)
      }
    }
    
    // Build the final tracking URL with all parameters directly
    let redirectUrl: string | undefined = undefined
    if (result.clickId) {
      try {
        // Look up the click record with offer and offerwall data
        const [record] = await db
          .select({
            click: offerwallClick,
            wall: offerwall,
            offerData: offer,
          })
          .from(offerwallClick)
          .innerJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
          .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
          .where(eq(offerwallClick.clickId, result.clickId))
          .limit(1)
        
        if (record) {
          // Build the final tracking URL with all parameters
          redirectUrl = buildOfferTrackingUrl(
            record.offerData,
            record.wall,
            record.click.externalUserId,
            result.clickId
          )
        } else {
          redirectUrl = `/api/offerwall/go/${result.clickId}`
        }
      } catch (error) {
        console.error("Error building tracking URL:", error)
        // Fallback to go endpoint if building URL fails
        redirectUrl = `/api/offerwall/go/${result.clickId}`
      }
    }
    
    // Normal traffic also sends any postbacks that are due for a retry.
    kickOutboundQueue()
    return NextResponse.json({
      success: true,
      redirectUrl: redirectUrl,
      clickId: result.clickId,
      offerId: result.offerId,
      points: result.points,
      payout: result.payout,
      externalUserId: result.externalUserId,
      ipAddress,
      userAgent,
      timestamp: new Date().toISOString(),
      autoConverted,
      pointsEarned: autoConverted ? pointsEarned : undefined,
      message: autoConverted ? `Test offer - automatically converted! You earned ${pointsEarned} points.` : undefined,
    })
  } catch (error) {
    console.error("Offerwall click error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
