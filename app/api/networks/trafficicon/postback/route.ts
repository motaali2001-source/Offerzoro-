import { NextRequest } from "next/server"
import { readCallbackParams } from "@/lib/postback/route-helpers"
import { handleTrafficIconPostback } from "@/lib/networks/trafficicon-postback"
import { requestIp } from "@/lib/tracking"

export const dynamic = "force-dynamic"
// Room to send the queued publisher/reward postbacks after answering.
export const maxDuration = 60

/**
 * Traffic Icon (Affise) postback. Add it in Traffic Icon → Profile →
 * Postbacks as a global postback (copy it from Admin → Networks).
 */
async function handle(request: NextRequest) {
  const sp = await readCallbackParams(request)
  const callerIp = requestIp(request.headers)
  let r: Awaited<ReturnType<typeof handleTrafficIconPostback>>
  try {
    r = await handleTrafficIconPostback(sp, { callerIp })
  } catch (error) {
    console.error("[trafficicon-postback] failed:", error)
    r = { status: 500, body: "0", outcome: "error", message: "Unexpected error" }
  }
  console.info(`[trafficicon-postback] ${r.body} ${r.outcome} (${r.status}) from ${callerIp ?? "unknown IP"}: ${r.message}`)
  // Refusals get a real error status so they show as failed in Affise's postback log.
  return new Response(r.body === "1" ? "OK" : r.message, {
    status: r.body === "1" ? 200 : r.status >= 400 ? r.status : 400,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  })
}

export const GET = handle
export const POST = handle
