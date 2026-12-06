import type { NextRequest } from "next/server"
import { isAdmin } from "@/lib/auth-utils"

/**
 * Scheduled jobs and admin-only maintenance URLs.
 * Allowed: Vercel Cron (with CRON_SECRET as a Bearer token when it is set,
 * else by its user agent), an external scheduler passing ?key=CRON_SECRET,
 * or a signed-in admin.
 */
export async function isCronOrAdmin(request: NextRequest): Promise<boolean> {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret) {
    if (request.headers.get("authorization") === `Bearer ${secret}`) return true
    if (request.nextUrl.searchParams.get("key") === secret) return true
  } else if ((request.headers.get("user-agent") || "").toLowerCase().startsWith("vercel-cron")) {
    return true
  }
  try {
    return await isAdmin()
  } catch {
    return false
  }
}

/** A signed-in admin, and nothing else (for URLs that change or reveal data). */
export async function isAdminRequest(): Promise<boolean> {
  try {
    return await isAdmin()
  } catch {
    return false
  }
}
