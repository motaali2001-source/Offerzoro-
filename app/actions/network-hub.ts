'use server'

import { requirePermission } from "@/lib/ops/access"
import { revalidatePath } from 'next/cache'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { offer, offerwallNetwork } from '@/lib/db/schema'
import { isAdmin } from '@/lib/auth-utils'
import { getInboundPostbackToken } from '@/lib/settings'
import { getPausedSources, setSourcePaused } from '@/lib/network-control'
import { syncAdBreakOffers } from '@/lib/adbreak'

const SITE = 'https://offerzoro.com'

type BuiltIn = { key: string; name: string; env: string[]; sync: () => Promise<unknown>; site?: string }

// OfferZoro runs on AdBreak Media only.
const BUILT_IN: BuiltIn[] = [
  { key: 'adbreak', name: 'AdBreak Media', env: ['ADBREAK_PUBLISHER_KEY', 'ADBREAK_PLACEMENT_IDENTIFIER'], sync: syncAdBreakOffers },
]

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Unauthorized')
}

export type NetworkEntry = {
  key: string
  name: string
  kind: 'built-in' | 'custom' | 'other'
  customId: number | null
  status: 'serving' | 'idle' | 'paused' | 'needs-setup' | 'error'
  configured: boolean
  missingEnv: string[]
  paused: boolean
  offersTotal: number
  offersActive: number
  conversions30d: number
  revenue30d: number
  payout30d: number
  conversionsAll: number
  lastOfferUpdate: string | null
  lastConversion: string | null
  lastSyncedAt: string | null
  lastSyncMessage: string | null
  postbackUrl: string | null
  topOffers: { id: number; name: string; image: string | null }[]
  canSync: boolean
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)

/** Every offer source that exists in the database, with live numbers. */
export async function getNetworkHub() {
  await requireAdmin()

  const [offerStats, convStats, top, customs, paused, token] = await Promise.all([
    db.execute(sql`
      select lower("externalSource") as src,
             count(*)::int as total,
             (count(*) filter (where "status" = 'active'))::int as active,
             max("updatedAt") as "lastUpdate"
      from "offer"
      where coalesce("externalSource", '') <> ''
      group by 1
    `),
    db.execute(sql`
      select lower(o."externalSource") as src,
             (count(*) filter (where c."createdAt" >= now() - interval '30 days' and c."status" = 'approved'))::int as conv30,
             coalesce(sum(coalesce(c."revenue", c."payout")::numeric) filter (where c."createdAt" >= now() - interval '30 days' and c."status" = 'approved'), 0) as rev30,
             coalesce(sum(c."payout"::numeric) filter (where c."createdAt" >= now() - interval '30 days' and c."status" = 'approved'), 0) as pay30,
             count(*)::int as "convAll",
             max(c."createdAt") as "lastConversion"
      from "conversion" c
      join "offer" o on o."id" = c."offerId"
      -- Approved money only; the last-conversion time still counts pending ones.
      where c."status" in ('approved', 'pending')
        and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
        and coalesce(o."externalSource", '') <> ''
      group by 1
    `),
    db.execute(sql`
      select src, id, name, image from (
        select lower("externalSource") as src, "id", "name", "image",
               row_number() over (partition by lower("externalSource") order by coalesce("popularity", 0) desc, "id" desc) as rn
        from "offer"
        where "status" = 'active' and coalesce("externalSource", '') <> ''
      ) t where rn <= 3
    `),
    db
      .select({
        id: offerwallNetwork.id,
        name: offerwallNetwork.name,
        slug: offerwallNetwork.slug,
        isActive: offerwallNetwork.isActive,
        lastSyncedAt: offerwallNetwork.lastSyncedAt,
        lastSyncStatus: offerwallNetwork.lastSyncStatus,
        lastSyncMessage: offerwallNetwork.lastSyncMessage,
        postbackToken: offerwallNetwork.postbackToken,
      })
      .from(offerwallNetwork),
    getPausedSources(),
    getInboundPostbackToken().catch(() => ''),
  ])

  const offersBy = new Map(rowsOf(offerStats).map((r) => [String(r.src), r]))
  const convBy = new Map(rowsOf(convStats).map((r) => [String(r.src), r]))
  const topBy = new Map<string, { id: number; name: string; image: string | null }[]>()
  for (const r of rowsOf(top)) {
    const list = topBy.get(String(r.src)) ?? []
    list.push({ id: num(r.id), name: String(r.name), image: (r.image as string) || null })
    topBy.set(String(r.src), list)
  }
  const globalPostback = token ? `${SITE}/api/postback?token=${token}` : null

  const base = (key: string) => {
    const o = offersBy.get(key) ?? {}
    const c = convBy.get(key) ?? {}
    return {
      offersTotal: num(o.total),
      offersActive: num(o.active),
      conversions30d: num(c.conv30),
      revenue30d: num(c.rev30),
      payout30d: num(c.pay30),
      conversionsAll: num(c.convAll),
      lastOfferUpdate: iso(o.lastUpdate),
      lastConversion: iso(c.lastConversion),
      topOffers: topBy.get(key) ?? [],
    }
  }

  const entries: NetworkEntry[] = []
  const seen = new Set<string>()

  for (const b of BUILT_IN) {
    seen.add(b.key)
    const missingEnv = b.env.filter((name) => !process.env[name])
    const configured = missingEnv.length === 0
    const stats = base(b.key)
    const isPaused = paused.has(b.key)
    entries.push({
      key: b.key,
      name: b.name,
      kind: 'built-in',
      customId: null,
      configured,
      missingEnv,
      paused: isPaused,
      status: isPaused ? 'paused' : !configured && stats.offersActive === 0 ? 'needs-setup' : stats.offersActive > 0 ? 'serving' : 'idle',
      lastSyncedAt: stats.lastOfferUpdate,
      lastSyncMessage: null,
      postbackUrl: globalPostback,
      canSync: configured && !isPaused,
      ...stats,
    })
  }

  const order = { serving: 0, error: 1, idle: 2, paused: 3, 'needs-setup': 4 }
  entries.sort((a, b) => order[a.status] - order[b.status] || b.offersActive - a.offersActive || a.name.localeCompare(b.name))

  return {
    entries,
    totals: {
      serving: entries.filter((e) => e.status === 'serving').length,
      activeOffers: entries.reduce((s, e) => s + e.offersActive, 0),
      conversions30d: entries.reduce((s, e) => s + e.conversions30d, 0),
      revenue30d: entries.reduce((s, e) => s + e.revenue30d, 0),
    },
  }
}

/** Pull fresh offers from one network now. */
export async function syncNetworkNow(key: string) {
  await requirePermission("offers.manage")
  await requireAdmin()
  const paused = await getPausedSources()
  if (paused.has(key.toLowerCase())) return { ok: false, message: 'This network is paused. Resume it first.' }
  try {
    const b = BUILT_IN.find((x) => x.key === key)
    if (!b) return { ok: false, message: 'This source has no sync.' }
    const missing = b.env.filter((name) => !process.env[name])
    if (missing.length) return { ok: false, message: `Missing settings: ${missing.join(', ')}` }
    const result = await b.sync()
    revalidatePath('/dashboard/networks')
    return { ok: true, message: summarize(result) }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Sync failed' }
  }
}

function summarize(result: unknown): string {
  if (!result || typeof result !== 'object') return 'Sync finished.'
  const r = result as Record<string, unknown>
  const parts: string[] = []
  for (const k of ['synced', 'created', 'inserted', 'updated', 'failed', 'deactivated']) {
    if (typeof r[k] === 'number') parts.push(`${r[k]} ${k}`)
  }
  if (typeof r.message === 'string' && r.message) parts.push(r.message)
  return parts.length ? `Sync finished: ${parts.join(', ')}.` : 'Sync finished.'
}

/** Pause or resume every offer from a network; the scheduled sync respects it. */
export async function setNetworkPaused(key: string, pause: boolean) {
  await requirePermission("offers.manage")
  await requireAdmin()
  const source = key.toLowerCase()
  await setSourcePaused(source, pause)
  const changed = await db
    .update(offer)
    .set({ status: pause ? 'paused' : 'active', updatedAt: new Date() })
    .where(and(sql`lower(${offer.externalSource}) = ${source}`, inArray(offer.status, pause ? ['active'] : ['paused'])))
    .returning({ id: offer.id })
  if (source.startsWith('network:')) {
    await db.update(offerwallNetwork).set({ isActive: !pause, updatedAt: new Date() }).where(eq(offerwallNetwork.slug, source.slice('network:'.length)))
  }
  revalidatePath('/dashboard/networks')
  return { ok: true, changed: changed.length }
}
