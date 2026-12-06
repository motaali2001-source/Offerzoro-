import { NextRequest } from "next/server"
import { handleGlobalTokenPostback } from "@/lib/postback/route-helpers"

export const dynamic = "force-dynamic"
// Room to send the queued publisher/reward postbacks after answering.
export const maxDuration = 60

// Older offerwall postback URL. Same token, same matching and recording as /api/postback.
export async function GET(request: NextRequest) {
  return handleGlobalTokenPostback(request, "offerwall")
}

export async function POST(request: NextRequest) {
  return handleGlobalTokenPostback(request, "offerwall")
}
