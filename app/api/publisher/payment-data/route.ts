import { NextResponse } from "next/server"
import { getRequestSession } from '@/lib/session'
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { loadPaymentSummary } from "@/lib/publisher-payments"

export async function GET() {
  try {
    const session = await getRequestSession()
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json(await loadPaymentSummary(session.user.id), {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    console.error("Error fetching payment data:", error)
    return NextResponse.json({ error: "Failed to fetch payment data" }, { status: 500 })
  }
}
