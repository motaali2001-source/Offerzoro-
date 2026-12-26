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
import {
  clearTrafficIconSettings,
  fetchTrafficIconFeed,
  getTrafficIconOptions,
  getTrafficIconSettings,
  getTrafficIconSyncState,
  normalizeTrafficIconSettings,
  saveTrafficIconOptions,
  saveTrafficIconSettings,
  syncTrafficIconOffers,
  trafficIconPostbackUrl,
  TRAFFICICON,
} from '@/lib/networks/trafficicon'
import { handleTrafficIconPostback } from '@/lib/networks/trafficicon-postback'
import {
  clearLootablySettings,
  fetchLootablyFeed,
  getLootablySettings,
  getLootablySyncState,
  LOOTABLY,
  lootablyHash,
  lootablyPostbackUrl,
  lootablyWebhookUrl,
  normalizeLootablySettings,
  saveLootablySettings,
  syncLootablyOffers,
} from '@/lib/networks/lootably'
import { handleLootablyPostback, handleLootablyWebhook } from '@/lib/networks/lootably-postback'
import {
  clearGemiAdSettings,
  fetchGemiAdFeed,
  GEMIAD,
  gemiAdPostbackUrl,
  getGemiAdSettings,
  getGemiAdSyncState,
  normalizeGemiAdSettings,
  saveGemiAdSettings,
  syncGemiAdOffers,
} from '@/lib/networks/gemiad'
import { handleGemiAdPostback } from '@/lib/networks/gemiad-postback'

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
  connect: 'torox' | 'trafficicon' | 'lootably' | 'gemiad' | null
  /** The saved connection, without the secret. */
  setup: { pubId: string; appId: string; keyHint: string; countries: string; platform: string; apiUrl: string; ipLock: boolean; ips: string } | null
  /** Traffic Icon: offers are added by hand; an API key (optional) syncs them. */
  trafficIcon?: { api: { apiUrl: string; keyHint: string; countries: string } | null; waitForApproval: boolean; ipLock: boolean; ips: string; manualOffers: number } | null
  /** Lootably: the saved connection, without secrets. */
  lootably?: { placementId: string; keyHint: string; secretSet: boolean; webhookSecretSet: boolean; creditPending: boolean; webhookUrl: string | null; countries: string } | null
  /** GemiAd: the saved connection, without secrets. */
  gemiad?: { placementId: string; keyHint: string; secretSet: boolean; countries: string } | null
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

  const [offerStats, convStats, top, customs, paused, token, torox, toroxSync, lastPostbacks, tiApi, tiOptions, tiSync, tiManual, loot, lootSync, gemi, gemiSync] = await Promise.all([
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
        select s."source", l."created_at", l."outcome", l."message"
        from unnest(array['network:torox', 'network:trafficicon', 'network:lootably', 'network:gemiad']) as s("source")
        cross join lateral (
          select p."created_at", p."outcome", p."message" from "postback_log" p
          where p."source" = s."source" order by p."created_at" desc limit 1
        ) l
      `)
      .catch(() => ({ rows: [] })),
    getTrafficIconSettings(),
    getTrafficIconOptions(),
    getTrafficIconSyncState(),
    db
      .execute(sql`select count(*)::int as n from "offer" where "externalSource" = 'trafficicon' and "userId" <> 'system-trafficicon' and "status" in ('active', 'paused')`)
      .catch(() => ({ rows: [{ n: 0 }] })),
    getLootablySettings(),
    getLootablySyncState(),
    getGemiAdSettings(),
    getGemiAdSyncState(),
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
    const isTi = b.connect === 'trafficicon'
    const isLoot = b.connect === 'lootably'
    const isGemi = b.connect === 'gemiad'
    const syncFailed =
      (isTorox && !!torox && !!toroxSync && !toroxSync.ok) ||
      (isTi && !!tiApi && !!tiSync && !tiSync.ok) ||
      (isLoot && !!loot && !!lootSync && !lootSync.ok) ||
      (isGemi && !!gemi && !!gemiSync && !gemiSync.ok)
    const pb = postbackBy.get(`network:${b.key}`)
    entries.push({
      key: b.key,
      name: b.name,
      kind: 'built-in',
      customId: null,
      // Traffic Icon works without an API key (offers added by hand).
      configured: isTi ? true : configured,
      missingEnv,
      paused: isPaused,
      status: isPaused
        ? 'paused'
        : syncFailed
          ? 'error'
          : (!configured || isTi) && stats.offersActive === 0
            ? 'needs-setup'
            : stats.offersActive > 0
              ? 'serving'
              : 'idle',
      lastSyncedAt: isTorox ? (toroxSync?.at ?? stats.lastOfferUpdate) : isTi && tiApi ? (tiSync?.at ?? stats.lastOfferUpdate) : isLoot && loot ? (lootSync?.at ?? stats.lastOfferUpdate) : isGemi && gemi ? (gemiSync?.at ?? stats.lastOfferUpdate) : stats.lastOfferUpdate,
      lastSyncMessage: syncFailed ? (isTi ? tiSync!.message : isLoot ? lootSync!.message : isGemi ? gemiSync!.message : toroxSync!.message) : null,
      postbackUrl: isTorox ? (token ? toroxPostbackUrl(SITE, token) : null) : isTi ? (token ? trafficIconPostbackUrl(SITE, token) : null) : isLoot ? (token ? lootablyPostbackUrl(SITE, token) : null) : isGemi ? (token ? gemiAdPostbackUrl(SITE, token) : null) : globalPostback,
      minimalPostbackUrl: isTorox && token ? toroxMinimalPostbackUrl(SITE, token) : null,
      canSync: configured && !isPaused,
      gemiad: isGemi && gemi ? { placementId: gemi.placementId, keyHint: keyHint(gemi.apiKey), secretSet: !!gemi.postbackSecret, countries: gemi.countries } : null,
      lootably:
        isLoot && loot
          ? {
              placementId: loot.placementId,
              keyHint: keyHint(loot.apiKey),
              secretSet: !!loot.postbackSecret,
              webhookSecretSet: !!loot.webhookSecret,
              creditPending: loot.creditPending,
              webhookUrl: token ? lootablyWebhookUrl(SITE, token) : null,
              countries: loot.countries,
            }
          : null,
      trafficIcon: isTi
        ? {
            api: tiApi ? { apiUrl: tiApi.apiUrl, keyHint: keyHint(tiApi.apiKey), countries: tiApi.countries } : null,
            waitForApproval: tiOptions.waitForApproval,
            ipLock: tiOptions.ipLock,
            ips: tiOptions.ips,
            manualOffers: num(rowsOf(tiManual)[0]?.n),
          }
        : null,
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

// ----------------------------------------------------------- Traffic Icon --

type TrafficIconApiInput = { apiUrl: string; apiKey?: string; countries?: string }

async function trafficIconFromInput(input: TrafficIconApiInput) {
  const saved = await getTrafficIconSettings()
  const opts = await getTrafficIconOptions()
  const s = normalizeTrafficIconSettings({ ...opts, apiUrl: input.apiUrl, apiKey: input.apiKey?.trim() || saved?.apiKey || '', countries: input.countries })
  if (!s.apiUrl) return { error: 'Enter the API address, e.g. https://api-yournetwork.affise.com (Traffic Icon → Profile → API).' }
  if (s.apiKey.length < 10) return { error: 'Paste your affiliate API key (Traffic Icon → Profile).' }
  return { settings: s }
}

/** Fetch the live offers without saving anything. */
export async function testTrafficIconApi(input: TrafficIconApiInput): Promise<{ ok: true; total: number; sample: string[]; skipped: number } | { ok: false; message: string }> {
  await requirePermission('offers.manage')
  const r = await trafficIconFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    const feed = await fetchTrafficIconFeed(r.settings)
    if (!feed.offers.length) return { ok: false, message: feed.raw ? `Connected, but none of the ${feed.raw} offers could be used.` : 'Connected, but there are no live offers on your account yet.' }
    return { ok: true, total: feed.offers.length, sample: feed.offers.slice(0, 4).map((o) => `${o.name} ($${o.payoutAmount.toFixed(2)})`), skipped: feed.skipped }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Traffic Icon did not answer' }
  }
}

/** Save the API connection (after a working test) and pull the offers. */
export async function saveTrafficIconApi(input: TrafficIconApiInput): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const r = await trafficIconFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    await fetchTrafficIconFeed(r.settings)
  } catch (e) {
    return { ok: false, message: `Not saved: ${e instanceof Error ? e.message : 'Traffic Icon did not answer'}` }
  }
  await saveTrafficIconSettings(r.settings)
  await logAudit(me, 'network.connect', `Connected the Traffic Icon API (${new URL(r.settings.apiUrl).host})`, { type: 'network', id: TRAFFICICON })
  if ((await getPausedSources()).has(TRAFFICICON)) {
    revalidatePath('/dashboard/networks')
    return { ok: true, message: 'Saved. Traffic Icon is paused, so its offers stay off the walls until you resume it.' }
  }
  try {
    const result = await syncTrafficIconOffers()
    revalidatePath('/dashboard/networks')
    revalidatePath('/dashboard/offers')
    return { ok: true, message: `Connected. ${result.total} offers: ${result.created} new, ${result.updated} updated.` }
  } catch (e) {
    revalidatePath('/dashboard/networks')
    return { ok: false, message: `Saved, but the first sync failed: ${e instanceof Error ? e.message : 'unknown error'}` }
  }
}

/** Forget the API key. Hand-added offers stay live; API offers leave the walls. */
export async function disconnectTrafficIconApi(): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  await clearTrafficIconSettings()
  const off = await db
    .update(offer)
    .set({ status: 'draft', updatedAt: new Date() })
    .where(and(eq(offer.externalSource, TRAFFICICON), eq(offer.userId, 'system-trafficicon'), inArray(offer.status, ['active', 'paused'])))
    .returning({ id: offer.id })
  await logAudit(me, 'network.disconnect', `Removed the Traffic Icon API key (${off.length} synced offers taken off the walls)`, { type: 'network', id: TRAFFICICON })
  revalidatePath('/dashboard/networks')
  return { ok: true, message: `API key removed. ${off.length} synced offers are off the walls; offers you added by hand stay live.` }
}

/** Wait-for-approval and IP lock for Traffic Icon postbacks. */
export async function saveTrafficIconPostbackOptions(input: { waitForApproval?: boolean; ipLock?: boolean; ips?: string }): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const cur = await getTrafficIconOptions()
  const ips = input.ips === undefined ? cur.ips : normalizeIps(input.ips)
  const ipLock = input.ipLock === undefined ? cur.ipLock : input.ipLock
  if (ipLock && !ips) return { ok: false, message: 'Add Traffic Icon\'s postback IP addresses first (ask your manager for them).' }
  const waitForApproval = input.waitForApproval === undefined ? cur.waitForApproval : input.waitForApproval
  await saveTrafficIconOptions({ waitForApproval, ipLock, ips })
  await logAudit(
    me,
    'network.update',
    `Traffic Icon postbacks: ${waitForApproval ? 'credit when approved' : 'credit pending too'}, ${ipLock ? `only from ${ips.split(',').join(', ')}` : 'any IP (token checked)'}`,
    { type: 'network', id: TRAFFICICON },
  )
  revalidatePath('/dashboard/networks')
  return { ok: true, message: 'Saved.' }
}

/** Run a postback for the latest Traffic Icon click through the real code, recording nothing. */
export async function testTrafficIconPostback(): Promise<{ ok: boolean; message: string }> {
  await requirePermission('offers.manage')
  const pick = async (table: 'click' | 'offerwall_click') =>
    rowsOf(
      await db.execute(sql`
        select c."clickId", o."externalId", o."payoutAmount" from ${sql.raw(`"${table}"`)} c join "offer" o on o."id" = c."offerId"
        where o."externalSource" = 'trafficicon' order by c."createdAt" desc limit 1
      `),
    )[0]
  const row = (await pick('click')) ?? (await pick('offerwall_click'))
  if (!row) return { ok: true, message: 'The postback address is ready. Nobody has clicked a Traffic Icon offer yet, so there is no click to test with.' }
  const sp = new URLSearchParams({
    click_id: String(row.clickId),
    offer_id: String(row.externalId),
    sum: String(Number(row.payoutAmount) || 1),
    currency: 'usd',
    status: '1',
    txid: `test-${Date.now()}`,
  })
  const r = await handleTrafficIconPostback(sp, { callerIp: null, dryRun: true })
  return {
    ok: r.body === '1',
    message: r.body === '1' ? `An approved postback for the latest Traffic Icon click would be ${r.outcome} (${r.match ?? 'no match'}). Nothing was recorded.` : `It would be refused: ${r.message}`,
  }
}

// --------------------------------------------------------------- Lootably --

type LootablyInput = { apiKey?: string; placementId: string; postbackSecret?: string; webhookSecret?: string; countries?: string }

async function lootablyFromInput(input: LootablyInput) {
  const saved = await getLootablySettings()
  const s = normalizeLootablySettings({
    apiKey: input.apiKey?.trim() || saved?.apiKey || '',
    placementId: input.placementId,
    postbackSecret: input.postbackSecret?.trim() || saved?.postbackSecret || '',
    webhookSecret: input.webhookSecret?.trim() || saved?.webhookSecret || '',
    creditPending: saved?.creditPending,
    countries: input.countries,
  })
  if (s.apiKey.length < 10) return { error: 'Paste the API key from Lootably → Offers API.' }
  if (s.placementId.length < 6) return { error: "Paste the placement's ID (Lootably → Placements)." }
  return { settings: s }
}

export async function testLootablyConnection(input: LootablyInput): Promise<{ ok: true; total: number; sample: string[]; skipped: number } | { ok: false; message: string }> {
  await requirePermission('offers.manage')
  const r = await lootablyFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    const feed = await fetchLootablyFeed(r.settings)
    if (!feed.offers.length) return { ok: false, message: feed.raw ? `Connected, but none of the ${feed.raw} offers could be used.` : 'Connected, but Lootably sent no offers for this placement.' }
    return { ok: true, total: feed.offers.length, sample: feed.offers.slice(0, 4).map((o) => `${o.name} ($${o.payoutAmount.toFixed(2)})`), skipped: feed.skipped }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Lootably did not answer' }
  }
}

export async function saveLootablyConnection(input: LootablyInput): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const r = await lootablyFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    await fetchLootablyFeed(r.settings)
  } catch (e) {
    return { ok: false, message: `Not saved: ${e instanceof Error ? e.message : 'Lootably did not answer'}` }
  }
  await saveLootablySettings(r.settings)
  await logAudit(me, 'network.connect', `Connected Lootably (placement ${r.settings.placementId})`, { type: 'network', id: LOOTABLY })
  if ((await getPausedSources()).has(LOOTABLY)) {
    revalidatePath('/dashboard/networks')
    return { ok: true, message: 'Saved. Lootably is paused, so its offers stay off the walls until you resume it.' }
  }
  try {
    const result = await syncLootablyOffers()
    revalidatePath('/dashboard/networks')
    revalidatePath('/dashboard/offers')
    return {
      ok: true,
      message: `Connected. ${result.total} offers: ${result.created} new, ${result.updated} updated.${r.settings.postbackSecret || r.settings.webhookSecret ? '' : ' Add the Postback Secret or Webhook Secret too, or conversions are refused.'}`,
    }
  } catch (e) {
    revalidatePath('/dashboard/networks')
    return { ok: false, message: `Saved, but the first sync failed: ${e instanceof Error ? e.message : 'unknown error'}` }
  }
}

export async function disconnectLootably(): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  await clearLootablySettings()
  const off = await db
    .update(offer)
    .set({ status: 'draft', updatedAt: new Date() })
    .where(and(eq(offer.externalSource, LOOTABLY), inArray(offer.status, ['active', 'paused'])))
    .returning({ id: offer.id })
  await logAudit(me, 'network.disconnect', `Disconnected Lootably (${off.length} offers taken off the walls)`, { type: 'network', id: LOOTABLY })
  revalidatePath('/dashboard/networks')
  return { ok: true, message: `Disconnected. ${off.length} Lootably offers are off the walls.` }
}

/** A signed postback for the latest Lootably click, run in dry-run. */
export async function testLootablyPostback(): Promise<{ ok: boolean; message: string }> {
  await requirePermission('offers.manage')
  const s = await getLootablySettings()
  if (!s) return { ok: false, message: 'Connect Lootably first.' }
  if (!s.postbackSecret) return { ok: false, message: "Add the Postback Secret (Lootably → Placements → Postback) first: without it every postback is refused." }
  const pick = async (table: 'click' | 'offerwall_click') =>
    rowsOf(
      await db.execute(sql`
        select c."clickId", o."externalId", o."payoutAmount" from ${sql.raw(`"${table}"`)} c join "offer" o on o."id" = c."offerId"
        where o."externalSource" = 'lootably' order by c."createdAt" desc limit 1
      `),
    )[0]
  const row = (await pick('click')) ?? (await pick('offerwall_click'))
  const userID = row ? String(row.clickId) : 'oz-test-user'
  const ip = '203.0.113.7'
  const revenue = row ? Number(row.payoutAmount || 1).toFixed(4) : '1.0000'
  const currencyReward = '100'
  const sp = new URLSearchParams({ userID, ip, revenue, currencyReward, offerID: row ? String(row.externalId) : 'test', transactionID: `test-${Date.now()}`, status: '1', hash: lootablyHash(userID, ip, revenue, currencyReward, s.postbackSecret) })
  const r = await handleLootablyPostback(sp, { callerIp: null, dryRun: true })
  if (!row) return { ok: r.body === '1', message: `Hash check works. Nobody has clicked a Lootably offer yet, so there's no click to match: ${r.message}` }
  return { ok: r.body === '1', message: r.body === '1' ? `A conversion for the latest Lootably click would be ${r.outcome} (${r.match ?? 'no match'}). Nothing was recorded.` : `It would be refused: ${r.message}` }
}

/** Webhooks: credit pending conversions at once, or wait for "approved". */
export async function setLootablyCreditPending(on: boolean): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const s = await getLootablySettings()
  if (!s) return { ok: false, message: 'Connect Lootably first.' }
  await saveLootablySettings({ ...s, creditPending: !!on })
  await logAudit(me, 'network.update', `Lootably webhooks: ${on ? 'credit pending conversions' : 'credit when approved'}`, { type: 'network', id: LOOTABLY })
  revalidatePath('/dashboard/networks')
  return { ok: true, message: on ? 'Pending conversions are credited straight away.' : 'Conversions are credited when Lootably approves them.' }
}

/** Run an "approved" webhook for the latest Lootably click through the real code, recording nothing. */
export async function testLootablyWebhook(): Promise<{ ok: boolean; message: string }> {
  await requirePermission('offers.manage')
  const s = await getLootablySettings()
  if (!s) return { ok: false, message: 'Connect Lootably first.' }
  if (!s.webhookSecret) return { ok: false, message: "Add the Webhook Secret (Lootably → Placements → Webhooks) first: without it every webhook is refused." }
  const pick = async (table: 'click' | 'offerwall_click') =>
    rowsOf(
      await db.execute(sql`
        select c."clickId", o."externalId", o."payoutAmount", o."conversionEvents" from ${sql.raw(`"${table}"`)} c join "offer" o on o."id" = c."offerId"
        where o."externalSource" = 'lootably' order by c."createdAt" desc limit 1
      `),
    )[0]
  const row = (await pick('click')) ?? (await pick('offerwall_click'))
  if (!row) return { ok: true, message: 'The webhook address is ready. Nobody has clicked a Lootably offer yet, so there is no click to test with.' }
  const events = Array.isArray(row.conversionEvents) ? (row.conversionEvents as { id?: string; payout?: number }[]) : []
  const r = await handleLootablyWebhook(
    {
      event: 'approved',
      data: {
        placementID: s.placementId,
        userID: String(row.clickId),
        transactionID: `test-${Date.now()}`,
        offerID: String(row.externalId),
        revenue: events[0]?.payout ?? Number(row.payoutAmount || 1),
        currencyReward: 100,
        offerType: events.length > 1 ? 'multistep' : 'singlestep',
        goalID: events.length > 1 ? String(events[0]?.id ?? '') : null,
      },
    },
    { secret: s.webhookSecret, type: 'approved', id: 'test' },
    { callerIp: null, token: new URLSearchParams(), dryRun: true },
  )
  return {
    ok: r.status === 200,
    message: r.status === 200 ? `An approved webhook for the latest Lootably click would be ${r.outcome} (${r.match ?? 'no match'}). Nothing was recorded.` : `It would be refused: ${r.message}`,
  }
}

// ----------------------------------------------------------------- GemiAd --

type GemiAdInput = { apiKey?: string; placementId: string; postbackSecret?: string; countries?: string }

async function gemiAdFromInput(input: GemiAdInput) {
  const saved = await getGemiAdSettings()
  const s = normalizeGemiAdSettings({
    apiKey: input.apiKey?.trim() || saved?.apiKey || '',
    placementId: input.placementId,
    postbackSecret: input.postbackSecret === undefined ? saved?.postbackSecret : input.postbackSecret.trim() || saved?.postbackSecret || '',
    countries: input.countries,
  })
  if (s.apiKey.length < 6) return { error: "Paste the API key (Secret key) from GemiAd's placement settings." }
  if (s.placementId.length < 3) return { error: 'Paste the placement ID from the GemiAd dashboard.' }
  return { settings: s }
}

export async function testGemiAdConnection(input: GemiAdInput): Promise<{ ok: true; total: number; sample: string[]; skipped: number } | { ok: false; message: string }> {
  await requirePermission('offers.manage')
  const r = await gemiAdFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  try {
    const feed = await fetchGemiAdFeed(r.settings)
    if (!feed.offers.length) return { ok: false, message: feed.raw ? `Connected, but none of the ${feed.raw} offers could be used.` : 'Connected, but GemiAd sent no offers for this placement.' }
    return { ok: true, total: feed.offers.length, sample: feed.offers.slice(0, 4).map((o) => `${o.name} ($${o.payoutAmount.toFixed(2)})`), skipped: feed.skipped }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'GemiAd did not answer' }
  }
}

/** Save and sync. The sync itself is the check (GemiAd allows 5 requests a minute). */
export async function saveGemiAdConnection(input: GemiAdInput): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  const r = await gemiAdFromInput(input)
  if ('error' in r) return { ok: false, message: r.error! }
  const previous = await getGemiAdSettings()
  await saveGemiAdSettings(r.settings)
  if ((await getPausedSources()).has(GEMIAD)) {
    await logAudit(me, 'network.connect', `Connected GemiAd (placement ${r.settings.placementId})`, { type: 'network', id: GEMIAD })
    revalidatePath('/dashboard/networks')
    return { ok: true, message: 'Saved. GemiAd is paused, so its offers stay off the walls until you resume it.' }
  }
  try {
    const result = await syncGemiAdOffers()
    await logAudit(me, 'network.connect', `Connected GemiAd (placement ${r.settings.placementId})`, { type: 'network', id: GEMIAD })
    revalidatePath('/dashboard/networks')
    revalidatePath('/dashboard/offers')
    return { ok: true, message: `Connected. ${result.total} offers: ${result.created} new, ${result.updated} updated.` }
  } catch (e) {
    // A first connection that fails isn't kept.
    if (previous) await saveGemiAdSettings(previous)
    else await clearGemiAdSettings()
    revalidatePath('/dashboard/networks')
    return { ok: false, message: `Not saved: ${e instanceof Error ? e.message : 'GemiAd did not answer'}` }
  }
}

export async function disconnectGemiAd(): Promise<{ ok: boolean; message: string }> {
  const me = await requirePermission('offers.manage')
  await clearGemiAdSettings()
  const off = await db
    .update(offer)
    .set({ status: 'draft', updatedAt: new Date() })
    .where(and(eq(offer.externalSource, GEMIAD), inArray(offer.status, ['active', 'paused'])))
    .returning({ id: offer.id })
  await logAudit(me, 'network.disconnect', `Disconnected GemiAd (${off.length} offers taken off the walls)`, { type: 'network', id: GEMIAD })
  revalidatePath('/dashboard/networks')
  return { ok: true, message: `Disconnected. ${off.length} GemiAd offers are off the walls.` }
}

export async function testGemiAdPostback(): Promise<{ ok: boolean; message: string }> {
  await requirePermission('offers.manage')
  if (!(await getGemiAdSettings())) return { ok: false, message: 'Connect GemiAd first.' }
  const pick = async (table: 'click' | 'offerwall_click') =>
    rowsOf(
      await db.execute(sql`
        select c."clickId", o."externalId", o."payoutAmount" from ${sql.raw(`"${table}"`)} c join "offer" o on o."id" = c."offerId"
        where o."externalSource" = 'gemiad' order by c."createdAt" desc limit 1
      `),
    )[0]
  const row = (await pick('click')) ?? (await pick('offerwall_click'))
  if (!row) return { ok: true, message: 'The postback address is ready. Nobody has clicked a GemiAd offer yet, so there is no click to test with.' }
  const sp = new URLSearchParams({ userId: String(row.clickId), offerId: String(row.externalId), payout: String(Number(row.payoutAmount) || 1), transactionId: `test-${Date.now()}`, status: '1' })
  const r = await handleGemiAdPostback(sp, { callerIp: null, dryRun: true })
  return { ok: r.body === '1', message: r.body === '1' ? `A conversion for the latest GemiAd click would be ${r.outcome} (${r.match ?? 'no match'}). Nothing was recorded.` : `It would be refused: ${r.message}` }
}
