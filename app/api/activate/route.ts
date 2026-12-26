import { NextResponse } from "next/server"
import { isAuthority, activate } from "@/lib/license/authority"

// The activation check-in. Runs only on the seller's license-authority instance.
// A customer installer POSTs its key here to claim it (single use).
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  if (!isAuthority()) {
    // A normal customer instance is not an activation server.
    return NextResponse.json({ ok: false, error: "Not an activation server." }, { status: 404 })
  }
  let body: { key?: string; domain?: string; fingerprint?: string }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 })
  }
  const key = (body.key ?? "").trim()
  if (!key) return NextResponse.json({ ok: false, error: "Missing license key." }, { status: 400 })

  const result = await activate(key, body.domain ?? "", body.fingerprint ?? "")
  if (result.ok) return NextResponse.json({ ok: true, status: result.status })
  const status = result.reason === "already-used" || result.reason === "revoked" || result.reason === "expired" ? 403 : 400
  return NextResponse.json({ ok: false, error: result.message, reason: result.reason }, { status })
}
