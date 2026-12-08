import { NextRequest } from "next/server"
import { readCallbackParams } from "@/lib/postback/route-helpers"
import { handleToroxPostback } from "@/lib/networks/torox-postback"
import { requestIp } from "@/lib/tracking"

export const dynamic = "force-dynamic"
// Room to send the queued publisher/reward postbacks after answering.
export const maxDuration = 60

/**
 * Torox postback. Paste in Torox → App Placement → Postback URL (copy it
 * from Admin → Networks → Torox). Answers "1" when handled, "0" when refused.
 */
async function handle(request: NextRequest) {
  const sp = await readCallbackParams(request)
  const r = await handleToroxPostback(sp, { callerIp: requestIp(request.headers) })
  return new Response(r.body, { status: r.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
}

export const GET = handle
export const POST = handle
