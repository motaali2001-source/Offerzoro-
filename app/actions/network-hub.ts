'use server'

import { requirePermission } from "@/lib/ops/access"
import { revalidatePath } from 'next/cache'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { offer, offerwallNetwork } from '@/lib/db/schema'
import { isAdmin } from '@/lib/auth-utils'
import { getInboundPostbackToken } from '@/lib/settings'
import { getPausedSources, setSourcePaused } from '@/lib/network-control'
import { BUILT_IN_NETWORKS as BUILT_IN } from '@/lib/networks/registry'
import {
  clearToroxSettings,
  fetchToroxFeed,
  getToroxSettings,
  getToroxSyncState,
  keyHint,
  normalizeIps,
  normalizeSettings,
  saveToroxSettings,
  TOROX_POSTBACK_IP,
  syncToroxOffers,
  toroxSignature,
  type ToroxSettings,
} from '@/lib/networks/torox'
import { handleToroxPostback } from '@/lib/networks/torox-postback'
import { logAudit } from '@/lib/ops/audit'
import { toroxMinimalPostbackUrl, toroxPostbackUrl } from '@/lib/networks/torox-url'

const SITE = 'https://offerzoro.com'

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
  /** Torox only: the URL for its "Minimal Parameter Postback" mode. */
  minimalPostbackUrl?: string | null
  topOffers: { id: number; name: string; image: string | null }[]
  canSync: boolean
  /** Connected from this page (no environment variables). */
  connect: 'torox' | null
  /** The saved connection, without the secret. */
  setup: { pubId: string; appId: string; keyHint: string; countries: string; platform: string; apiUrl: string; ipLock: boolean; ips: string } | null
  /** The latest postback this network sent. */
  lastPostback: { at: string; outcome: string; message: string | null } | null
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)

/** Every offer source that exists in the database, with live numbers. */
export async function getNetworkHub() {
  await requireAdmin()

  const [offerStats, convStats, top, customs, paused, token, torox, toroxSync, lastPostbacks] = await Promise.all([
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
    getToroxSettings(),
    getToroxSyncState(),
    db
      .execute(sql`
        select distinct on ("source") "source", "created_at", "outcome", "message" from "postback_log"
        where "source" in ('network:torox') order by "source", "created_at" desc
      `)
      .catch(() => ({ rows: [] })),
  ])
  void customs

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

  const postbackBy = new Map(rowsOf(lastPostbacks).map((r) => [String(r.source), r]))

  for (const b of BUILT_IN) {
    seen.add(b.key)
    const missingEnv = b.env.filter((name) => !process.env[name])
    const configured = await b.isConfigured()
    const stats = base(b.key)
    const isPaused = paused.has(b.key)
    const isTorox = b.connect === 'torox'
    const syncFailed = isTorox && !!torox && !!toroxSync && !toroxSync.ok
    const pb = postbackBy.get(`network:${b.key}`)
    entries.push({
      key: b.key,
      name: b.name,
      kind: 'built-in',
      customId: null,
      configured,
      missingEnv,
      paused: isPaused,
      status: isPaused
        ? 'paused'
        : syncFailed
          ? 'error'
          : !configured && stats.offersActive === 0
            ? 'needs-setup'
            : stats.offersActive > 0
              ? 'serving'
              : 'idle',
      lastSyncedAt: isTorox ? (toroxSync?.at ?? stats.lastOfferUpdate) : stats.lastOfferUpdate,
      lastSyncMessage: syncFailed ? toroxSync!.message : null,
      postbackUrl: isTorox ? (token ? toroxPostbackUrl(SITE, token) : null) : globalPostback,
      minimalPostbackUrl: isTorox && token ? toroxMinimalPostbackUrl(SITE, token) : null,
      canSync: configured && !isPaused,
      connect: b.connect ?? null,
      setup:
        isTorox && torox
          ? { pubId: torox.pubId, appId: torox.appId, keyHint: keyHint(torox.secretKey), countries: torox.countries, platform: torox.platform, apiUrl: torox.apiUrl, ipLock: torox.ipLock, ips: torox.ips }
          : null,
      lastPostback: pb ? { at: iso(pb.created_at)!, outcome: String(pb.outcome), message: (pb.message as string | null) ?? null } : null,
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
    if (!(await b.isConfigured())) return { ok: false, message: `Connect ${b.name} first.` }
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
  for (const k of ['synced', 'created', 'inserted', 'updated', 'ended', 'failed', 'deactivated']) {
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

// ------------------------------------------------------------------ Torox --

type ToroxInput = { pubId: string; appId: string; secretKey?: string; countries?: string; platform?: string; apiUrl?: string }

/** The input with the saved App Key filled in when the field was left blank. */
async function toroxFromInput(input: ToroxInput) {
  const saved = await getToroxSettings()
  const s = normalizeSettings({
    pubId: input.pubId,
    appId: input.appId,
    secretKey: input.secretKey?.trim() || saved?.secretKey || '',
    countries: input.countries,
    platform: input.platform as ToroxSettings['platform'],
    apiUrl: input.apiUrl,
    // Postback IP settings live on the Torox card, so a reconnect keeps them.
    ipLock: saved?.ipLock,
    ips: saved?.ips,
  })
  if (!/^\d{1,12}$/.test(s.pubId)) return { error: 'Publisher ID is a number. Find it in Torox → Account.' }
  if (!/^\d{1,12}$/.test(s.appId)) return { error: 'App ID is a number. Find it in Torox → App Placements.' }
  if (s.secretKey.length < 6) return { error: 'Paste the App Key (secret key) of that placement.' }
  return { settings: s }
}

/** Fetch the feed without saving anything: how many offers, a few names. */
export async function testToroxConnection(input: ToroxInput): Promise<{ ok: true; total: number; sample: string[]; endpoint: string; skipped: number } | { ok: false; message: string }> {
  await requirePermission('offers.manage')
  const r = await toroxFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    const feed = await fetchToroxFeed(r.settings)
    if (!feed.offers.length) return { ok: false, message: feed.raw ? 'Torox answered, but none of its offers had a usable name and link.' : 'Connected, but Torox sent no offers for this placement yet.' }
    return { ok: true, total: feed.offers.length, sample: feed.offers.slice(0, 4).map((o) => `${o.name} ($${o.payoutAmount.toFixed(2)})`), endpoint: feed.endpoint, skipped: feed.skipped }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Torox did not answer' }
  }
}

/** Save the connection (after a working test) and pull the offers. */
export async function saveToroxConnection(input: ToroxInput): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const r = await toroxFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    await fetchToroxFeed(r.settings)
  } catch (e) {
    return { ok: false, message: `Not saved: ${e instanceof Error ? e.message : 'Torox did not answer'}` }
  }
  await saveToroxSettings(r.settings)
  await logAudit(me, 'network.connect', `Connected Torox (publisher ${r.settings.pubId}, placement ${r.settings.appId})`, { type: 'network', id: 'torox' })
  const paused = await getPausedSources()
  if (paused.has('torox')) {
    revalidatePath('/dashboard/networks')
    return { ok: true, message: 'Saved. Torox is paused, so its offers stay off the walls until you resume it.' }
  }
  try {
    const result = await syncToroxOffers()
    revalidatePath('/dashboard/networks')
    revalidatePath('/dashboard/offers')
    return { ok: true, message: `Connected. ${result.total} offers: ${result.created} new, ${result.updated} updated.` }
  } catch (e) {
    revalidatePath('/dashboard/networks')
    return { ok: false, message: `Saved, but the first sync failed: ${e instanceof Error ? e.message : 'unknown error'}` }
  }
}

/** Accept Torox postbacks only from its postback IP(s). */
export async function saveToroxPostbackIps(input: { ipLock: boolean; ips?: string }): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const s = await getToroxSettings()
  if (!s) return { ok: false, message: 'Connect Torox first.' }
  const ips = input.ips === undefined ? s.ips : normalizeIps(input.ips)
  if (input.ips !== undefined && !ips) return { ok: false, message: `Enter at least one IP address, e.g. ${TOROX_POSTBACK_IP}.` }
  await saveToroxSettings({ ...s, ipLock: !!input.ipLock, ips })
  await logAudit(
    me,
    'network.update',
    input.ipLock ? `Torox postbacks: only from ${ips.split(',').join(', ')}` : 'Torox postbacks: accepted from any IP (token and signature still checked)',
    { type: 'network', id: 'torox' },
  )
  revalidatePath('/dashboard/networks')
  return { ok: true, message: input.ipLock ? 'Only Torox\'s postback IP is accepted now.' : 'Postbacks from any IP are accepted (token and signature still checked).' }
}

/** Forget the connection; Torox offers leave the walls (kept as drafts). */
export async function disconnectTorox(): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  await clearToroxSettings()
  const off = await db
    .update(offer)
    .set({ status: 'draft', updatedAt: new Date() })
    .where(and(eq(offer.externalSource, 'torox'), inArray(offer.status, ['active', 'paused'])))
    .returning({ id: offer.id })
  await logAudit(me, 'network.disconnect', `Disconnected Torox (${off.length} offers taken off the walls)`, { type: 'network', id: 'torox' })
  revalidatePath('/dashboard/networks')
  return { ok: true, message: `Disconnected. ${off.length} Torox offers are off the walls.` }
}

/**
 * Check the postback end to end without recording anything: a signed
 * Torox postback for the latest Torox click (if any) goes through the same
 * code as a real one, in dry-run.
 */
export async function testToroxPostback(): Promise<{ ok: boolean; message: string }> {
  await requirePermission('offers.manage')
  const s = await getToroxSettings()
  if (!s) return { ok: false, message: 'Connect Torox first.' }
  const latest = rowsOf(
    await db.execute(sql`
      select c."clickId", o."externalId", o."payoutAmount" from "click" c join "offer" o on o."id" = c."offerId"
      where o."externalSource" = 'torox' order by c."createdAt" desc limit 1
    `),
  )[0]
  const wall = latest
    ? undefined
    : rowsOf(
        await db.execute(sql`
          select c."clickId", o."externalId", o."payoutAmount" from "offerwall_click" c join "offer" o on o."id" = c."offerId"
          where o."externalSource" = 'torox' order by c."createdAt" desc limit 1
        `),
      )[0]
  const row = latest ?? wall
  const oid = row ? String(row.externalId) : '1'
  const userId = row ? String(row.clickId) : 'oz-test-user'
  const sp = new URLSearchParams({
    id: `test-${Date.now()}`,
    oid,
    user_id: userId,
    amount: '100',
    payout: row ? String(Number(row.payoutAmount) || 1) : '1',
    o_name: 'Test',
    sig: toroxSignature(oid, userId, s.secretKey),
  })
  const r = await handleToroxPostback(sp, { callerIp: null, dryRun: true })
  if (!row) return { ok: r.body === '1', message: `Signature check works. No one has clicked a Torox offer yet, so there's no real click to match: ${r.message}` }
  return {
    ok: r.body === '1',
    message: r.body === '1' ? `A conversion for the latest Torox click would be ${r.outcome} (${r.match ?? 'no match'}). Nothing was recorded.` : `It would be refused: ${r.message}`,
  }
}
