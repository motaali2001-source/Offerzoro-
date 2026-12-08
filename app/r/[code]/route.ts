import { NextRequest, NextResponse } from "next/server"
import { findReferrer, recordReferralVisit, REF_COOKIE } from "@/lib/programs/referrals"
import { requestIp } from "@/lib/tracking"

export const dynamic = "force-dynamic"

/**
 * A publisher's invite link: offerzoro.com/r/{publisher ID}. Remembers the
 * referrer for 30 days, then opens sign-up.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const target = new URL("/sign-up", request.nextUrl.origin)
  const referrer = await findReferrer(code).catch(() => null)
  if (!referrer) return NextResponse.redirect(target)
  await recordReferralVisit(referrer.id, requestIp(request.headers), request.headers.get("user-agent"))
  target.searchParams.set("ref", code)
  const res = NextResponse.redirect(target)
  res.cookies.set(REF_COOKIE, code, { maxAge: 30 * 86400, path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" })
  return res
}
