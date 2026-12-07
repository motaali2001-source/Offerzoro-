import { NextResponse, type NextRequest } from "next/server"

/**
 * Tells the admin layout which page is being opened, so it can send admins
 * whose role can't use that page back to Overview before anything renders.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers)
  headers.set("x-oz-path", request.nextUrl.pathname)
  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: ["/dashboard/:path*"],
}
