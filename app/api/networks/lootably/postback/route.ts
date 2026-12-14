import { NextRequest } from "next/server"
import { readCallbackParams } from "@/lib/postback/route-helpers"
import { handleLootablyPostback } from "@/lib/networks/lootably-postback"
import { requestIp } from "@/lib/tracking"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Lootably postback. Paste in Lootably → Placements → Postback (copy it from Admin → Networks). */
async function handle(request: NextRequest) {
  const sp = await readCallbackParams(request)
  const callerIp = requestIp(request.headers)
  let r: Awaited<ReturnType<typeof handleLootablyPostback>>
  try {
    r = await handleLootablyPostback(sp, { callerIp })
  } catch (error) {
    console.error("[lootably-postback] failed:", error)
    r = { status: 500, body: "Unexpected error", outcome: "error", message: "Unexpected error" }
  }
  console.info(`[lootably-postback] ${r.body === "1" ? "1" : "0"} ${r.outcome} (${r.status}) from ${callerIp ?? "unknown IP"}: ${r.message}`)
  // Lootably counts only the body "1" as success; anything else is an error message.
  return new Response(r.body, { status: r.body === "1" ? 200 : r.status >= 400 ? r.status : 400, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
}

export const GET = handle
export const POST = handle
