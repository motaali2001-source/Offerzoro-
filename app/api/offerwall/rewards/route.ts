import { NextRequest, NextResponse } from "next/server"
import { getUserRewardStatus } from "@/app/actions/offerwall"

export async function GET(request: NextRequest) {
  const apiKey = request.nextUrl.searchParams.get("api_key")
  const userId = request.nextUrl.searchParams.get("user_id")
  
  if (!apiKey) {
    return NextResponse.json({ error: "API key required" }, { status: 400 })
  }
  
  if (!userId) {
    return NextResponse.json({ error: "User ID required" }, { status: 400 })
  }
  
  const result = await getUserRewardStatus(apiKey, userId)
  
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 404 })
  }
  
  return NextResponse.json(result)
}
