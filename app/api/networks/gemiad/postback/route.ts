import { NextRequest } from "next/server"
import { readCallbackParams } from "@/lib/postback/route-helpers"
import { handleGemiAdPostback } from "@/lib/networks/gemiad-postback"
import { requestIp } from "@/lib/tracking"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** GemiAd postback. Paste in GemiAd → Placement → Postback (copy it from Admin → Networks). */
async function handle(request: NextRequest) {
  const sp = await readCallbackParams(request)
  const callerIp = requestIp(request.headers)
  let r: Awaited<ReturnType<typeof handleGemiAdPostback>>
  try {
    r = await handleGemiAdPostback(sp, { callerIp })
  } catch (error) {
    console.error("[gemiad-postback] failed:", error)
    r = { status: 500, body: "Unexpected error", outcome: "error", message: "Unexpected error" }
  }
  console.info(`[gemiad-postback] ${r.body === "1" ? "1" : "0"} ${r.outcome} (${r.status}) from ${callerIp ?? "unknown IP"}: ${r.message}`)
  // GemiAd gets "1" when handled; a refusal gets an error status.
  return new Response(r.body === "1" ? "1" : r.message, { status: r.body === "1" ? 200 : r.status >= 400 ? r.status : 400, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
}

export const GET = handle
export const POST = handle
