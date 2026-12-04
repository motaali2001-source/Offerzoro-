import { cache } from 'react'
import { headers } from 'next/headers'
import { eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'

/**
 * The signed-in session, looked up once per request however many layouts,
 * pages and helpers ask for it. (Each lookup used to be its own database
 * round trip, several times per page.)
 */
export const getRequestSession = cache(async () => auth.api.getSession({ headers: await headers() }))

/** The signed-in user's role, once per request. Read from the session when it carries it. */
export const getRequestRole = cache(async (): Promise<'admin' | 'publisher' | null> => {
  const session = await getRequestSession()
  if (!session?.user) return null
  const fromSession = (session.user as { role?: string | null }).role
  if (fromSession === 'admin' || fromSession === 'publisher') return fromSession
  const [row] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  return (row?.role as 'admin' | 'publisher') ?? null
})
