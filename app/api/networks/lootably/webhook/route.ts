import { NextRequest } from "next/server"
import { handleLootablyWebhook, type LootablyWebhook } from "@/lib/networks/lootably-postback"
import { requestIp } from "@/lib/tracking"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * Lootably Conversion Webhooks (approved / pending / rejected). Paste this
 * URL (copy it from Admin → Networks → Lootably) in all three fields of the
 * placement's Webhooks tab.
 */
export async function POST(request: NextRequest) {
  const callerIp = requestIp(request.headers)
  let body: LootablyWebhook
  try {
    body = (await request.json()) as LootablyWebhook
  } catch {
    return new Response("Body must be JSON", { status: 400 })
  }
  let r: Awaited<ReturnType<typeof handleLootablyWebhook>>
  try {
    r = await handleLootablyWebhook(
      body,
      {
        secret: request.headers.get("x-lootably-webhook-secret"),
        type: request.headers.get("x-lootably-webhook-type"),
        id: request.headers.get("x-lootably-webhook-id"),
      },
      { callerIp, token: request.nextUrl.searchParams },
    )
  } catch (error) {
    console.error("[lootably-webhook] failed:", error)
    r = { status: 500, body: "Unexpected error", outcome: "error", message: "Unexpected error" }
  }
  console.info(`[lootably-webhook] ${body?.event ?? "?"} ${r.outcome} (${r.status}) from ${callerIp ?? "unknown IP"}: ${r.message}`)
  // Any 2xx acknowledges; Lootably retries (up to 5 times) on anything else.
  return new Response(r.body, { status: r.status >= 200 && r.status < 300 ? 200 : r.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
}

export function GET() {
  return new Response("Lootably conversion webhooks are POST requests.", { status: 405 })
}
