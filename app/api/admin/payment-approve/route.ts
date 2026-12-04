import { NextResponse } from "next/server"

// Retired: this endpoint approved payouts against the wrong balance (unapproved
// earnings) and created a second payout record instead of settling the
// publisher's request. Payout requests are now settled with
// PATCH /api/admin/payouts/[id] { action: "complete" | "reject" }.
export async function POST() {
  return NextResponse.json(
    { error: "This action was retired. Use the payout request's Mark paid / Reject buttons." },
    { status: 410 },
  )
}
