import { NextResponse } from "next/server"
import { getRequestSession } from "@/lib/session"
import { loadPublisherWallet } from "@/lib/payouts/publisher"

export const dynamic = "force-dynamic"

/** Balances, next payout, payout schedule, methods and payout history for the signed-in publisher. */
export async function GET() {
  const session = await getRequestSession()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const wallet = await loadPublisherWallet(session.user.id)
  if (!wallet) return NextResponse.json({ error: "No publisher account" }, { status: 404 })
  // Full payout details stay in the panel; the API only shares the masked destination.
  const { method, ...rest } = wallet
  return NextResponse.json(
    { ...rest, method: method ? { key: method.key, label: method.label, destination: method.destination, waiting: method.waiting } : null },
    { headers: { "Cache-Control": "no-store" } },
  )
}
