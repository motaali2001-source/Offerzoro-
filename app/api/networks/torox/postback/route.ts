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
  const callerIp = requestIp(request.headers)
  let r: Awaited<ReturnType<typeof handleToroxPostback>>
  try {
    r = await handleToroxPostback(sp, { callerIp })
  } catch (error) {
    console.error("[torox-postback] failed:", error)
    r = { status: 500, body: "0", outcome: "error", message: "Unexpected error" }
  }
  // One line per postback (no token, no signature) so problems show in the logs.
  console.info(`[torox-postback] ${r.body} ${r.outcome} (${r.status}) from ${callerIp ?? "unknown IP"}: ${r.message}`)
  // Torox reads only the body: "1" = received, "0" = received incorrectly
  // (it retries). Always HTTP 200, so its Postback Tester shows our answer
  // instead of a generic error.
  return new Response(r.body, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
}

export const GET = handle
export const POST = handle
