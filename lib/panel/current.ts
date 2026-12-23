import { cache } from "react"
import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { affiliate } from "@/lib/db/schema"
import { getRequestSession } from "@/lib/session"

// Who is using the publisher panel right now. Shared by the panel's server
// actions and its read-only API routes.

export class PanelAuthError extends Error {
  constructor(
    message: string,
    readonly status: 401 | 403,
  ) {
    super(message)
  }
}

/**
 * The publisher row for the signed-in user's email, or null. Read once per
 * request: the layout, the page and every helper that needs it share this
 * one lookup.
 */
export const publisherForSession = cache(async () => {
  const session = await getRequestSession()
  if (!session?.user) return null
  const [row] = await db.select().from(affiliate).where(eq(affiliate.email, session.user.email)).limit(1)
  return row ?? null
})

/** The signed-in, active publisher (once per request). */
export const currentPublisher = cache(async () => {
  const session = await getRequestSession()
  if (!session?.user) throw new PanelAuthError("Please sign in again", 401)
  const row = await publisherForSession()
  if (!row || row.status !== "active") throw new PanelAuthError("Your publisher account isn't active", 403)
  return row
})

export type PanelPublisher = Awaited<ReturnType<typeof currentPublisher>>

export function siteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "https://offerzoro.com"
  return raw.replace(/\/+$/, "")
}

export const smartLinkUrl = (pub: { id: number }) => `${siteUrl()}/s/${encodeURIComponent(String(pub.id))}`

/**
 * JSON for the panel's read-only routes: never cached, 401/403 when the
 * visitor isn't an active publisher, 500 without internals otherwise.
 */
export async function panelJson<T>(label: string, run: (pub: PanelPublisher) => Promise<T>): Promise<NextResponse> {
  const headers = { "Cache-Control": "private, no-store" }
  try {
    const pub = await currentPublisher()
    return NextResponse.json(await run(pub), { headers })
  } catch (e) {
    if (e instanceof PanelAuthError) return NextResponse.json({ error: e.message }, { status: e.status, headers })
    console.error(`[panel] ${label}:`, e)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500, headers })
  }
}
