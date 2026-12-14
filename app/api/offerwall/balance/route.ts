import { NextRequest, NextResponse } from "next/server"
import { getUserRewardStatus } from "@/app/actions/offerwall"

// A user's balance on one offerwall. balance = rewards credited (approved
// conversions, the ones a "confirmed" reward postback was sent for);
// pending = rewards of completed offers still waiting for approval.
export async function GET(request: NextRequest) {
  const apiKey = request.nextUrl.searchParams.get("api_key")
  const userId = request.nextUrl.searchParams.get("user_id")

  if (!apiKey || !userId) {
    return NextResponse.json({ error: "API key and user_id required" }, { status: 400 })
  }

  const status = await getUserRewardStatus(apiKey, userId)
  if (status.error) {
    return NextResponse.json({ error: status.error }, { status: 404 })
  }

  return NextResponse.json({
    userId,
    balance: status.totalPoints,
    pending: status.pendingPoints,
    completedOffers: status.completedOffers,
    pendingOffers: status.pendingOffers,
    totalClicks: status.rewards.length,
  })
}
