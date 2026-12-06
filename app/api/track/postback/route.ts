import { NextRequest } from "next/server"
import { handleGlobalTokenPostback } from "@/lib/postback/route-helpers"

export const dynamic = "force-dynamic"
// Room to send the queued publisher/reward postbacks after answering.
export const maxDuration = 60

// Older postback URL. Same token, same matching and recording as /api/postback.
export async function GET(request: NextRequest) {
  return handleGlobalTokenPostback(request, "track")
}

export async function POST(request: NextRequest) {
  return handleGlobalTokenPostback(request, "track")
}
