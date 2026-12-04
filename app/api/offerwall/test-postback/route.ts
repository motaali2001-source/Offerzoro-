import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { offerwallClick, offer } from "@/lib/db/schema"
import { eq, and, desc } from "drizzle-orm"
import { isAdmin } from "@/lib/auth-utils"
import { recordOfferwallConversion } from "@/lib/offerwall-conversion"

// Admin-only testing tool: converts a real offerwall click as if the network
// had sent its postback. It creates a real conversion and fires the real
// reward postback, so it must never be open to the public.
export async function GET(request: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const userId = searchParams.get("user_id")
    const clickId = searchParams.get("click_id")

    // Find the click to test - either by click_id or get the latest one for user
    let clickRecord

    if (clickId) {
      [clickRecord] = await db
        .select({
          id: offerwallClick.id,
          clickId: offerwallClick.clickId,
          offerId: offerwallClick.offerId,
          externalUserId: offerwallClick.externalUserId,
          pointsAwarded: offerwallClick.pointsAwarded,
          status: offerwallClick.status,
          offerName: offer.name,
          payoutAmount: offer.payoutAmount,
        })
        .from(offerwallClick)
        .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
        .where(eq(offerwallClick.clickId, clickId))
        .limit(1)
    } else if (userId) {
      [clickRecord] = await db
        .select({
          id: offerwallClick.id,
          clickId: offerwallClick.clickId,
          offerId: offerwallClick.offerId,
          externalUserId: offerwallClick.externalUserId,
          pointsAwarded: offerwallClick.pointsAwarded,
          status: offerwallClick.status,
          offerName: offer.name,
          payoutAmount: offer.payoutAmount,
        })
        .from(offerwallClick)
        .innerJoin(offer, eq(offerwallClick.offerId, offer.id))
        .where(
          and(
            eq(offerwallClick.externalUserId, userId),
            eq(offerwallClick.status, "clicked")
          )
        )
        .orderBy(desc(offerwallClick.createdAt))
        .limit(1)
    }

    if (!clickRecord) {
      return NextResponse.json({
        error: "No pending click found",
        message: "User needs to click an offer first before testing postback",
        help: "Pass ?click_id=xxx or ?user_id=xxx to find a click to convert"
      }, { status: 404 })
    }

    // Simulate the network postback through the same shared function that
    // /api/offerwall/postback uses (no HTTP round-trip, no token in a URL).
    const result = await recordOfferwallConversion(clickRecord.clickId, {
      payout: clickRecord.payoutAmount || "0",
      transactionId: `test_${Date.now()}`,
    })

    if (!result.ok) {
      return NextResponse.json({
        error: "Postback failed",
        details: { error: result.error },
        clickInfo: {
          clickId: clickRecord.clickId,
          externalUserId: clickRecord.externalUserId,
          offerName: clickRecord.offerName,
          status: clickRecord.status,
        }
      }, { status: 400 })
    }

    if (result.alreadyConverted) {
      return NextResponse.json({
        success: true,
        message: "This click already has a conversion; nothing was changed.",
        conversion: { clickId: clickRecord.clickId, status: clickRecord.status },
      })
    }

    return NextResponse.json({
      success: true,
      message: "Test postback completed successfully!",
      conversion: {
        clickId: clickRecord.clickId,
        externalUserId: clickRecord.externalUserId,
        offerName: clickRecord.offerName,
        pointsAwarded: result.pointsAwarded,
        payout: result.payout,
        status: "converted",
      },
      postbackResult: result,
    })
  } catch (error) {
    console.error("Test postback error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
