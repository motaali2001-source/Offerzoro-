import { NextRequest } from "next/server"
import { handleGlobalTokenPostback } from "@/lib/postback/route-helpers"

export const dynamic = "force-dynamic"
// Room to send the queued publisher/reward postbacks after answering.
export const maxDuration = 60

/**
 * THE postback URL. Give this one URL to every network:
 *   https://offerzoro.com/api/postback?token=TOKEN&click_id={network macro for sub1}
 *     &payout={payout}&txid={transaction id}&status={status}
 *
 * Our click ID is sent to the network in click_id, sub1 and any template slot
 * of the offer link, so whatever macro the network echoes it back with, the
 * click is found. All matching and recording lives in lib/postback/inbound.ts.
 */
export async function GET(request: NextRequest) {
  return handleGlobalTokenPostback(request, "global")
}

export async function POST(request: NextRequest) {
  return handleGlobalTokenPostback(request, "global")
}
