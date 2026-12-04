'use server'

import { auth } from '@/lib/auth'
import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { offer, conversion, user } from '@/lib/db/schema'
import { and, eq, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { syncAdBreakOffers } from '@/lib/adbreak'

async function requireAdmin() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  if (u?.role !== 'admin') throw new Error('Unauthorized')
  return session.user.id
}

export interface BuiltInNetworkStatus {
  slug: string
  name: string
  description: string
  configured: boolean
  offersSynced: number
  conversions: number
}

// Read-only status for the built-in AdBreak Media integration. AdBreak is not
// part of the configurable networks table — it syncs via env-var credentials
// and stores offers with externalSource = "adbreak".
export async function getAdBreakStatus(): Promise<BuiltInNetworkStatus> {
  await requireAdmin()

  const configured = Boolean(
    process.env.ADBREAK_PUBLISHER_KEY && process.env.ADBREAK_PLACEMENT_IDENTIFIER,
  )

  let offersSynced = 0
  let conversions = 0
  try {
    const [offerRow] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(offer)
      .where(eq(offer.externalSource, 'adbreak'))
    offersSynced = offerRow?.n ?? 0

    const [convRow] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(conversion)
      .innerJoin(offer, eq(conversion.offerId, offer.id))
      .where(eq(offer.externalSource, 'adbreak'))
    conversions = convRow?.n ?? 0
  } catch {
    // counts are best-effort
  }

  return {
    slug: 'adbreak',
    name: 'AdBreak Media',
    description:
      'Built-in integration. Offers sync automatically from AdBreak using your environment credentials.',
    configured,
    offersSynced,
    conversions,
  }
}

export async function syncAdBreak(): Promise<
  { ok: true; synced: number; skipped?: number } | { ok: false; error: string }
> {
  await requireAdmin()
  try {
    const result = await syncAdBreakOffers()
    revalidatePath('/dashboard/networks')
    return { ok: true, synced: (result as { synced?: number })?.synced ?? 0 }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Sync failed' }
  }
}
