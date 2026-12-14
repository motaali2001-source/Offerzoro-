import { NextResponse, type NextRequest } from "next/server"
import { getSessionCookie } from "better-auth/cookies"

/**
 * Admin pages:
 * - No session cookie at all: straight to the admin sign-in, before any page
 *   code runs (otherwise the page's data loading fails first and fills the
 *   server logs with "Unauthorized" errors).
 * - Otherwise tells the admin layout which page is being opened, so it can
 *   send admins whose role can't use that page back to Overview before
 *   anything renders. The layout still checks the session itself.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = request.nextUrl.clone()
    url.pathname = "/admin/login"
    url.search = ""
    return NextResponse.redirect(url)
  }
  const headers = new Headers(request.headers)
  headers.set("x-oz-path", request.nextUrl.pathname)
  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: ["/dashboard/:path*"],
}
