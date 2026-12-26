'use server'

import { revalidatePath } from 'next/cache'
import { eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { affiliate, offerwall } from '@/lib/db/schema'
import { isAdmin } from '@/lib/auth-utils'
import { ensureOfferwallAdminTables, getActiveBoost } from '@/lib/offerwall-admin/store'
import { getCachedIpRisks } from '@/lib/ip-quality'
import { intelVerdict } from '@/lib/ip-assessment'
import { wallReviews } from "@/lib/ops/wall-rules"
import { postbackUrlProblem } from "@/lib/postback/url-guard"
import { logAudit } from "@/lib/ops/audit"
import { getAdminIdentity } from "@/lib/ops/access"

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Unauthorized')
  await ensureOfferwallAdminTables()
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown): Row[] => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)
const str = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v))

// Converted clicks: the click row is flipped to converted, then approved.
const CONVERTED = sql`('converted', 'approved')`

// ===================================================================== list

export interface WallSummary {
  id: number
  name: string
  isActive: boolean
  currencyName: string
  pointsPerDollar: number
  publisherCutPercent: number
  userPayoutPercent: number
  hasPostback: boolean
  createdAt: string
  affiliateId: number
  publisherName: string | null
  publisherAffId: string | null
  impressions: number
  clicks30: number
  users30: number
  conversions30: number
  revenue30: number
  payout30: number
  points30: number
  lastActivity: string | null
  failedPostbacks7d: number
  review: "pending" | "approved" | "rejected" | "suspended" | null
  reviewNote: string | null
}

export interface WallsOverview {
  walls: WallSummary[]
  totals: { live: number; total: number; clicks30: number; conversions30: number; revenue30: number; points30: number; users30: number; failedPostbacks7d: number; pendingReview: number }
  boostsRunning: number
  blocks: number
  rules: number
}

export async function getOfferwallsOverview(): Promise<WallsOverview> {
  await requireAdmin()
  const [walls, clicks, convs, failed, counts] = await Promise.all([
    db
      .select({
        id: offerwall.id,
        name: offerwall.name,
        isActive: offerwall.isActive,
        currencyName: offerwall.currencyName,
        pointsPerDollar: offerwall.pointsPerDollar,
        publisherCutPercent: offerwall.publisherCutPercent,
        userPayoutPercent: offerwall.userPayoutPercent,
        postbackUrl: offerwall.postbackUrl,
        impressions: offerwall.totalImpressions,
        createdAt: offerwall.createdAt,
        affiliateId: offerwall.affiliateId,
        publisherName: affiliate.name,
        publisherAffId: affiliate.visibleAffId,
      })
      .from(offerwall)
      .leftJoin(affiliate, eq(offerwall.affiliateId, affiliate.id)),
    db.execute(sql`
      select "offerwallId" as wid, count(*)::int as clicks, count(distinct "externalUserId")::int as users, max("createdAt") as last
      from "offerwall_click" where "createdAt" > now() - interval '30 days' group by 1`),
    db.execute(sql`
      select oc."offerwallId" as wid, count(*)::int as conv, coalesce(sum(c."revenue"), 0) as rev,
             coalesce(sum(c."payout"), 0) as pay, coalesce(sum(c."userReward"), 0) as pts, max(c."createdAt") as last
      from "conversion" c join "offerwall_click" oc on oc."clickId" = c."clickId"
      where c."createdAt" > now() - interval '30 days' and c."status" not in ('rejected', 'chargeback')
      group by 1`),
    db.execute(sql`
      select "offerwall_id" as wid, count(*)::int as n from "offerwall_postback_log"
      where "status" = 'failed' and "created_at" > now() - interval '7 days' group by 1`),
    db.execute(sql`
      select
        (select count(*)::int from "offerwall_boost" where "starts_at" <= now() and "ends_at" > now()) as boosts,
        (select count(*)::int from "offerwall_block") as blocks,
        (select count(*)::int from "offerwall_offer_rule") as rules`),
  ])

  const clickBy = new Map(rowsOf(clicks).map((r) => [num(r.wid), r]))
  const convBy = new Map(rowsOf(convs).map((r) => [num(r.wid), r]))
  const failBy = new Map(rowsOf(failed).map((r) => [num(r.wid), num(r.n)]))
  const reviewBy = await wallReviews(walls.map((w) => w.id))

  const list: WallSummary[] = walls.map((w) => {
    const c = clickBy.get(w.id) ?? {}
    const v = convBy.get(w.id) ?? {}
    const lastClick = iso(c.last)
    const lastConv = iso(v.last)
    return {
      id: w.id,
      name: w.name,
      isActive: w.isActive,
      currencyName: w.currencyName,
      pointsPerDollar: w.pointsPerDollar,
      publisherCutPercent: num(w.publisherCutPercent),
      userPayoutPercent: num(w.userPayoutPercent),
      hasPostback: !!w.postbackUrl?.trim(),
      createdAt: w.createdAt.toISOString(),
      affiliateId: w.affiliateId,
      publisherName: w.publisherName,
      publisherAffId: w.publisherAffId,
      impressions: w.impressions,
      clicks30: num(c.clicks),
      users30: num(c.users),
      conversions30: num(v.conv),
      revenue30: num(v.rev),
      payout30: num(v.pay),
      points30: num(v.pts),
      lastActivity: [lastClick, lastConv].filter(Boolean).sort().pop() ?? null,
      failedPostbacks7d: failBy.get(w.id) ?? 0,
      review: reviewBy.get(w.id)?.status ?? null,
      reviewNote: reviewBy.get(w.id)?.note ?? null,
    }
  })
  // Walls waiting for review first, then the busiest.
  list.sort((a, b) => Number(b.review === "pending") - Number(a.review === "pending") || b.conversions30 - a.conversions30 || b.clicks30 - a.clicks30 || b.createdAt.localeCompare(a.createdAt))

  const k = rowsOf(counts)[0] ?? {}
  return {
    walls: list,
    totals: {
      live: list.filter((w) => w.isActive).length,
      total: list.length,
      clicks30: list.reduce((s, w) => s + w.clicks30, 0),
      conversions30: list.reduce((s, w) => s + w.conversions30, 0),
      revenue30: list.reduce((s, w) => s + w.revenue30, 0),
      points30: list.reduce((s, w) => s + w.points30, 0),
      users30: list.reduce((s, w) => s + w.users30, 0),
      failedPostbacks7d: list.reduce((s, w) => s + w.failedPostbacks7d, 0),
      pendingReview: list.filter((w) => w.review === "pending").length,
    },
    boostsRunning: num(k.boosts),
    blocks: num(k.blocks),
    rules: num(k.rules),
  }
}

// ===================================================================== detail

export interface WallDetail {
  wall: {
    id: number
    name: string
    isActive: boolean
    apiKeyHint: string
    previewPath: string
    currencyName: string
    pointsPerDollar: number
    publisherCutPercent: number
    userPayoutPercent: number
    postbackUrl: string | null
    primaryColor: string
    theme: string
    impressions: number
    createdAt: string
    affiliateId: number
    publisherName: string | null
    publisherAffId: string | null
    publisherEmail: string | null
  }
  totals: { clicks30: number; users30: number; conversions30: number; revenue30: number; payout30: number; points30: number; clicksAll: number; conversionsAll: number; pending: number }
  daily: { day: string; clicks: number; conversions: number; points: number }[]
  topOffers: { id: number; name: string; image: string | null; clicks: number; conversions: number; payout: number }[]
  countries: { country: string; clicks: number; conversions: number }[]
  devices: { device: string; clicks: number }[]
  postbacks: { sent7d: number; failed7d: number; lastFailure: string | null }
  boost: { multiplier: number; label: string | null; endsAt: string } | null
}

export async function getOfferwallDetail(id: number): Promise<WallDetail | null> {
  await requireAdmin()
  const [w] = await db
    .select({ wall: offerwall, publisherName: affiliate.name, publisherAffId: affiliate.visibleAffId, publisherEmail: affiliate.email })
    .from(offerwall)
    .leftJoin(affiliate, eq(offerwall.affiliateId, affiliate.id))
    .where(eq(offerwall.id, id))
    .limit(1)
  if (!w) return null

  const [totals, daily, topOffers, countries, devices, postbacks, boost] = await Promise.all([
    db.execute(sql`
      select
        (select count(*)::int from "offerwall_click" where "offerwallId" = ${id} and "createdAt" > now() - interval '30 days') as clicks30,
        (select count(distinct "externalUserId")::int from "offerwall_click" where "offerwallId" = ${id} and "createdAt" > now() - interval '30 days') as users30,
        (select count(*)::int from "offerwall_click" where "offerwallId" = ${id}) as clicks_all,
        (select count(*)::int from "conversion" c join "offerwall_click" oc on oc."clickId" = c."clickId"
           where oc."offerwallId" = ${id} and c."status" not in ('rejected', 'chargeback')) as conv_all,
        (select count(*)::int from "conversion" c join "offerwall_click" oc on oc."clickId" = c."clickId"
           where oc."offerwallId" = ${id} and c."status" = 'pending') as pending,
        c30.conv, c30.rev, c30.pay, c30.pts
      from (
        select count(*)::int as conv, coalesce(sum(c."revenue"), 0) as rev, coalesce(sum(c."payout"), 0) as pay, coalesce(sum(c."userReward"), 0) as pts
        from "conversion" c join "offerwall_click" oc on oc."clickId" = c."clickId"
        where oc."offerwallId" = ${id} and c."createdAt" > now() - interval '30 days' and c."status" not in ('rejected', 'chargeback')
      ) c30`),
    db.execute(sql`
      with days as (select generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') as d)
      select to_char(days.d, 'YYYY-MM-DD') as day,
        (select count(*)::int from "offerwall_click" x where x."offerwallId" = ${id} and x."createdAt" >= days.d and x."createdAt" < days.d + interval '1 day') as clicks,
        (select count(*)::int from "offerwall_click" x where x."offerwallId" = ${id} and x."status" in ${CONVERTED} and x."convertedAt" >= days.d and x."convertedAt" < days.d + interval '1 day') as conversions,
        (select coalesce(sum(x."pointsAwarded"), 0)::int from "offerwall_click" x where x."offerwallId" = ${id} and x."status" in ${CONVERTED} and x."convertedAt" >= days.d and x."convertedAt" < days.d + interval '1 day') as points
      from days order by days.d`),
    db.execute(sql`
      select o."id", o."name", o."image", count(*)::int as clicks,
        count(*) filter (where oc."status" in ${CONVERTED})::int as conversions,
        coalesce(sum(c."payout") filter (where c."status" not in ('rejected', 'chargeback')), 0) as payout
      from "offerwall_click" oc
      join "offer" o on o."id" = oc."offerId"
      left join "conversion" c on c."clickId" = oc."clickId"
      where oc."offerwallId" = ${id} and oc."createdAt" > now() - interval '30 days'
      group by o."id", o."name", o."image"
      order by conversions desc, clicks desc limit 8`),
    db.execute(sql`
      select coalesce(nullif("country", ''), 'Unknown') as country, count(*)::int as clicks,
        count(*) filter (where "status" in ${CONVERTED})::int as conversions
      from "offerwall_click" where "offerwallId" = ${id} and "createdAt" > now() - interval '30 days'
      group by 1 order by clicks desc limit 8`),
    db.execute(sql`
      select coalesce(nullif("device", ''), 'unknown') as device, count(*)::int as clicks
      from "offerwall_click" where "offerwallId" = ${id} and "createdAt" > now() - interval '30 days'
      group by 1 order by clicks desc`),
    db.execute(sql`
      select count(*) filter (where "status" = 'sent')::int as sent, count(*) filter (where "status" = 'failed')::int as failed,
        max("last_attempt_at") filter (where "status" = 'failed') as last_failure
      from "offerwall_postback_log" where "offerwall_id" = ${id} and "created_at" > now() - interval '7 days'`),
    getActiveBoost(id),
  ])

  const t = rowsOf(totals)[0] ?? {}
  const p = rowsOf(postbacks)[0] ?? {}
  return {
    wall: {
      id: w.wall.id,
      name: w.wall.name,
      isActive: w.wall.isActive,
      apiKeyHint: `…${w.wall.apiKey.slice(-6)}`,
      previewPath: `/offerwall/${encodeURIComponent(w.wall.apiKey)}/admin-preview`,
      currencyName: w.wall.currencyName,
      pointsPerDollar: w.wall.pointsPerDollar,
      publisherCutPercent: num(w.wall.publisherCutPercent),
      userPayoutPercent: num(w.wall.userPayoutPercent),
      postbackUrl: w.wall.postbackUrl,
      primaryColor: w.wall.primaryColor || '#10b981',
      theme: w.wall.theme || 'dark',
      impressions: w.wall.totalImpressions,
      createdAt: w.wall.createdAt.toISOString(),
      affiliateId: w.wall.affiliateId,
      publisherName: w.publisherName,
      publisherAffId: w.publisherAffId,
      publisherEmail: w.publisherEmail,
    },
    totals: {
      clicks30: num(t.clicks30),
      users30: num(t.users30),
      conversions30: num(t.conv),
      revenue30: num(t.rev),
      payout30: num(t.pay),
      points30: num(t.pts),
      clicksAll: num(t.clicks_all),
      conversionsAll: num(t.conv_all),
      pending: num(t.pending),
    },
    daily: rowsOf(daily).map((r) => ({ day: String(r.day), clicks: num(r.clicks), conversions: num(r.conversions), points: num(r.points) })),
    topOffers: rowsOf(topOffers).map((r) => ({ id: num(r.id), name: String(r.name), image: str(r.image), clicks: num(r.clicks), conversions: num(r.conversions), payout: num(r.payout) })),
    countries: rowsOf(countries).map((r) => ({ country: String(r.country), clicks: num(r.clicks), conversions: num(r.conversions) })),
    devices: rowsOf(devices).map((r) => ({ device: String(r.device), clicks: num(r.clicks) })),
    postbacks: { sent7d: num(p.sent), failed7d: num(p.failed), lastFailure: iso(p.last_failure) },
    boost,
  }
}

export async function updateOfferwallSettings(
  id: number,
  data: {
    name: string
    isActive: boolean
    pointsPerDollar: number
    currencyName: string
    publisherCutPercent: number
    userPayoutPercent: number
    postbackUrl: string
    primaryColor: string
    theme: string
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin()
  const name = data.name.trim()
  if (!name) return { ok: false, error: 'Give the wall a name' }
  if (!Number.isFinite(data.pointsPerDollar) || data.pointsPerDollar < 1) return { ok: false, error: 'Points per $1 must be at least 1' }
  for (const [label, v] of [['Publisher cut', data.publisherCutPercent], ['User share', data.userPayoutPercent]] as const) {
    if (!Number.isFinite(v) || v < 0 || v > 100) return { ok: false, error: `${label} must be between 0 and 100` }
  }
  const postbackUrl = data.postbackUrl.trim()
  if (postbackUrl && !/^https?:\/\//i.test(postbackUrl)) return { ok: false, error: 'The postback URL must start with http:// or https://' }
  const problem = postbackUrl ? await postbackUrlProblem(postbackUrl) : null
  if (problem) return { ok: false, error: problem }
  if (!/^#[0-9a-f]{6}$/i.test(data.primaryColor)) return { ok: false, error: 'Pick a colour like #10b981' }

  await db
    .update(offerwall)
    .set({
      name,
      isActive: data.isActive,
      pointsPerDollar: Math.round(data.pointsPerDollar),
      currencyName: data.currencyName.trim() || 'Points',
      publisherCutPercent: data.publisherCutPercent.toFixed(2),
      userPayoutPercent: data.userPayoutPercent.toFixed(2),
      postbackUrl: postbackUrl || null,
      primaryColor: data.primaryColor,
      theme: data.theme === 'light' ? 'light' : 'dark',
      updatedAt: new Date(),
    })
    .where(eq(offerwall.id, id))
  await logAudit(await getAdminIdentity(), 'wall.settings', `Changed settings of offerwall ${name}${data.isActive ? '' : ' (wall off)'}`, { type: 'offerwall', id })
  revalidatePath('/dashboard/offerwalls')
  revalidatePath(`/dashboard/offerwalls/${id}`)
  revalidatePath('/publisher/offerwall')
  return { ok: true }
}

// ===================================================================== users

export interface WallUser {
  wallId: number
  wallName: string
  userId: string
  clicks: number
  conversions: number
  points: number
  ips: number
  countries: number
  firstSeen: string
  lastSeen: string
  lastIp: string | null
  lastCountry: string | null
  avgSecondsToConvert: number | null
  sharedIpUsers: number
  ipVerdict: 'good' | 'review' | 'risky' | null
  flags: string[]
  blocked: { id: number; kind: string; scope: 'wall' | 'all' } | null
}

export interface BlockRow {
  id: number
  wallId: number
  wallName: string | null
  kind: 'user' | 'ip'
  value: string
  reason: string | null
  createdAt: string
}

export async function getOfferwallUsers(opts: { wallId?: number | null; search?: string; filter?: 'all' | 'flagged' | 'blocked' } = {}): Promise<{ users: WallUser[]; blocks: BlockRow[] }> {
  await requireAdmin()
  const wallId = opts.wallId ?? null
  const like = opts.search?.trim() ? `%${opts.search.trim()}%` : null

  // The 300 most recently active users: found from the newest clicks (not by
  // grouping every click ever), then their full numbers are read user by user.
  // The window is exact whenever it holds 300 users; when it doesn't (and was
  // full), a wider window is tried, then all clicks.
  const wallCond = wallId !== null ? sql`oc."offerwallId" = ${wallId}` : sql`true`
  const searchCond = like ? sql`(oc."externalUserId" ilike ${like} or oc."ipAddress" ilike ${like})` : sql`true`
  const usersQuery = (window: number | null) => db.execute(sql`
    with win as materialized (
      select oc."offerwallId" as wid, oc."externalUserId" as uid, oc."createdAt" as created
      from "offerwall_click" oc
      where ${wallCond} and ${searchCond}
      order by oc."createdAt" desc
      ${window !== null ? sql`limit ${window}` : sql``}
    ),
    recent as (
      select wid, uid from win group by 1, 2 order by max(created) desc limit 300
    ),
    u as (
      select r.wid, r.uid,
        count(*)::int as clicks,
        count(*) filter (where oc."status" in ${CONVERTED})::int as conversions,
        coalesce(sum(oc."pointsAwarded") filter (where oc."status" in ${CONVERTED}), 0)::int as points,
        count(distinct oc."ipAddress")::int as ips,
        count(distinct oc."country")::int as countries,
        min(oc."createdAt") as first_seen,
        max(oc."createdAt") as last_seen,
        (array_agg(oc."ipAddress" order by oc."createdAt" desc))[1] as last_ip,
        (array_agg(oc."country" order by oc."createdAt" desc))[1] as last_country,
        avg(extract(epoch from (oc."convertedAt" - oc."createdAt"))) filter (where oc."convertedAt" >= oc."createdAt") as avg_ctit
      from recent r
      join "offerwall_click" oc on oc."offerwallId" = r.wid and oc."externalUserId" = r.uid
      where ${searchCond}
      group by r.wid, r.uid
    )
    select u.*, w."name" as wall_name, (select count(*) from win)::int as win_n,
      (select count(distinct x."externalUserId")::int from "offerwall_click" x where x."offerwallId" = u.wid and x."ipAddress" = u.last_ip) as shared_ip_users
    from u join "offerwall" w on w."id" = u.wid
    order by u.last_seen desc`)

  const windows = [20_000, 200_000, null] as const
  let res = await usersQuery(windows[0])
  for (let i = 0; i < windows.length - 1; i++) {
    const got = rowsOf(res)
    const windowFull = got.length > 0 && num(got[0].win_n) >= (windows[i] ?? Infinity)
    if (got.length >= 300 || !windowFull) break
    res = await usersQuery(windows[i + 1])
  }

  const blocks = await listBlocksInternal(wallId)
  const rows = rowsOf(res)
  const intel = await getCachedIpRisks(rows.map((r) => String(r.last_ip ?? '')).filter(Boolean))

  let users: WallUser[] = rows.map((r) => {
    const wid = num(r.wid)
    const uid = String(r.uid)
    const lastIp = str(r.last_ip)
    const avg = r.avg_ctit === null || r.avg_ctit === undefined ? null : Math.round(num(r.avg_ctit))
    const shared = num(r.shared_ip_users)
    const verdict = lastIp ? intelVerdict(intel[lastIp]) : null
    const flags: string[] = []
    if (verdict === 'risky') flags.push('Risky IP')
    else if (verdict === 'review') flags.push('VPN or proxy')
    if (shared >= 3) flags.push(`${shared} users on one IP`)
    if (avg !== null && avg < 60 && num(r.conversions) > 0) flags.push('Converts very fast')
    if (num(r.countries) >= 2) flags.push(`${num(r.countries)} countries`)
    if (num(r.ips) >= 5) flags.push(`${num(r.ips)} IPs`)
    const block =
      blocks.find((b) => b.kind === 'user' && b.value === uid && (b.wallId === wid || b.wallId === 0)) ??
      (lastIp ? blocks.find((b) => b.kind === 'ip' && b.value === lastIp && (b.wallId === wid || b.wallId === 0)) : undefined)
    return {
      wallId: wid,
      wallName: String(r.wall_name),
      userId: uid,
      clicks: num(r.clicks),
      conversions: num(r.conversions),
      points: num(r.points),
      ips: num(r.ips),
      countries: num(r.countries),
      firstSeen: iso(r.first_seen) ?? '',
      lastSeen: iso(r.last_seen) ?? '',
      lastIp,
      lastCountry: str(r.last_country),
      avgSecondsToConvert: avg,
      sharedIpUsers: shared,
      ipVerdict: verdict,
      flags,
      blocked: block ? { id: block.id, kind: block.kind, scope: block.wallId === 0 ? 'all' : 'wall' } : null,
    }
  })
  if (opts.filter === 'flagged') users = users.filter((u) => u.flags.length > 0)
  if (opts.filter === 'blocked') users = users.filter((u) => u.blocked)
  return { users, blocks }
}

async function listBlocksInternal(wallId: number | null): Promise<BlockRow[]> {
  const res = await db.execute(sql`
    select b."id", b."offerwall_id", b."kind", b."value", b."reason", b."created_at", w."name" as wall_name
    from "offerwall_block" b left join "offerwall" w on w."id" = b."offerwall_id"
    where ${wallId !== null ? sql`b."offerwall_id" in (0, ${wallId})` : sql`true`}
    order by b."created_at" desc`)
  return rowsOf(res).map((r) => ({
    id: num(r.id),
    wallId: num(r.offerwall_id),
    wallName: str(r.wall_name),
    kind: r.kind === 'ip' ? 'ip' : 'user',
    value: String(r.value),
    reason: str(r.reason),
    createdAt: iso(r.created_at) ?? '',
  }))
}

export async function blockOfferwallTarget(input: { wallId: number; kind: 'user' | 'ip'; value: string; reason?: string }) {
  await requireAdmin()
  const value = input.value.trim()
  if (!value) return { ok: false as const, error: 'Nothing to block' }
  await db.execute(sql`
    insert into "offerwall_block" ("offerwall_id", "kind", "value", "reason")
    values (${Math.max(0, input.wallId)}, ${input.kind}, ${value}, ${input.reason?.trim() || null})
    on conflict ("offerwall_id", "kind", "value") do update set "reason" = excluded."reason"`)
  await logAudit(await getAdminIdentity(), 'wall.block', `Blocked ${input.kind === 'ip' ? 'IP' : 'user'} ${value} ${input.wallId > 0 ? `on offerwall #${input.wallId}` : 'on every wall'}${input.reason?.trim() ? `: ${input.reason.trim()}` : ''}`, { type: 'offerwall', id: Math.max(0, input.wallId) })
  revalidatePath('/dashboard/offerwalls')
  return { ok: true as const }
}

export async function unblockOfferwallTarget(blockId: number) {
  await requireAdmin()
  const gone = await db.execute(sql`delete from "offerwall_block" where "id" = ${blockId} returning "kind", "value", "offerwall_id"`)
  const b = rowsOf(gone)[0]
  if (b) await logAudit(await getAdminIdentity(), 'wall.unblock', `Unblocked ${b.kind === 'ip' ? 'IP' : 'user'} ${String(b.value)}`, { type: 'offerwall', id: Number(b.offerwall_id) })
  revalidatePath('/dashboard/offerwalls')
  return { ok: true as const }
}

// ===================================================================== offers & boosts

export interface OfferControlRow {
  id: number
  name: string
  image: string | null
  category: string | null
  payout: number
  source: string | null
  rule: 'hide' | 'feature' | null
  inherited: 'hide' | 'feature' | null
  clicks30: number
  conversions30: number
}

export interface BoostRow {
  id: number
  wallId: number
  wallName: string | null
  multiplier: number
  label: string | null
  startsAt: string
  endsAt: string
  state: 'running' | 'scheduled' | 'ended'
}

export async function getOfferControl(opts: { wallId?: number | null; search?: string; view?: 'all' | 'hidden' | 'featured' } = {}): Promise<{ offers: OfferControlRow[]; boosts: BoostRow[]; counts: { hidden: number; featured: number } }> {
  await requireAdmin()
  const scope = opts.wallId ?? 0
  const like = opts.search?.trim() ? `%${opts.search.trim()}%` : null
  const view = opts.view ?? 'all'

  const res = await db.execute(sql`
    with r as (
      select "offer_id",
        max("action") filter (where "offerwall_id" = ${scope}) as rule,
        max("action") filter (where "offerwall_id" = 0 and ${scope} <> 0) as inherited
      from "offerwall_offer_rule" where "offerwall_id" in (0, ${scope}) group by 1
    ),
    s as (
      select "offerId" as oid, count(*)::int as clicks, count(*) filter (where "status" in ${CONVERTED})::int as conv
      from "offerwall_click"
      where "createdAt" > now() - interval '30 days' and ${scope !== 0 ? sql`"offerwallId" = ${scope}` : sql`true`}
      group by 1
    )
    select o."id", o."name", o."image", o."category", o."payoutAmount", o."externalSource",
      r.rule, r.inherited, coalesce(s.clicks, 0) as clicks, coalesce(s.conv, 0) as conv
    from "offer" o
    left join r on r."offer_id" = o."id"
    left join s on s.oid = o."id"
    where o."status" = 'active'
      and ${like ? sql`(o."name" ilike ${like} or o."category" ilike ${like} or o."externalId" ilike ${like})` : sql`true`}
      and ${view === 'hidden' ? sql`r.rule = 'hide'` : view === 'featured' ? sql`r.rule = 'feature'` : sql`true`}
    order by (r.rule is not null) desc, coalesce(s.conv, 0) desc, coalesce(s.clicks, 0) desc, o."popularity" desc nulls last, o."id" desc
    limit 80`)

  const counts = rowsOf(
    await db.execute(sql`
      select count(*) filter (where "action" = 'hide')::int as hidden, count(*) filter (where "action" = 'feature')::int as featured
      from "offerwall_offer_rule" where "offerwall_id" = ${scope}`),
  )[0] ?? {}

  return {
    offers: rowsOf(res).map((r) => ({
      id: num(r.id),
      name: String(r.name),
      image: str(r.image),
      category: str(r.category),
      payout: num(r.payoutAmount),
      source: str(r.externalSource),
      rule: r.rule === 'hide' || r.rule === 'feature' ? r.rule : null,
      inherited: r.inherited === 'hide' || r.inherited === 'feature' ? r.inherited : null,
      clicks30: num(r.clicks),
      conversions30: num(r.conv),
    })),
    boosts: await listBoostsInternal(opts.wallId ?? null),
    counts: { hidden: num(counts.hidden), featured: num(counts.featured) },
  }
}

export async function setOfferRule(input: { wallId: number; offerId: number; action: 'hide' | 'feature' | null }) {
  await requireAdmin()
  const wallId = Math.max(0, input.wallId)
  if (input.action === null) {
    await db.execute(sql`delete from "offerwall_offer_rule" where "offerwall_id" = ${wallId} and "offer_id" = ${input.offerId}`)
  } else {
    await db.execute(sql`
      insert into "offerwall_offer_rule" ("offerwall_id", "offer_id", "action") values (${wallId}, ${input.offerId}, ${input.action})
      on conflict ("offerwall_id", "offer_id") do update set "action" = excluded."action", "created_at" = now()`)
  }
  revalidatePath('/dashboard/offerwalls')
  return { ok: true as const }
}

async function listBoostsInternal(wallId: number | null): Promise<BoostRow[]> {
  const res = await db.execute(sql`
    select b."id", b."offerwall_id", b."multiplier", b."label", b."starts_at", b."ends_at", w."name" as wall_name,
      case when b."starts_at" <= now() and b."ends_at" > now() then 'running' when b."starts_at" > now() then 'scheduled' else 'ended' end as state
    from "offerwall_boost" b left join "offerwall" w on w."id" = b."offerwall_id"
    where ${wallId !== null ? sql`b."offerwall_id" in (0, ${wallId})` : sql`true`}
      and b."ends_at" > now() - interval '30 days'
    order by (b."ends_at" > now()) desc, b."starts_at" desc
    limit 30`)
  return rowsOf(res).map((r) => ({
    id: num(r.id),
    wallId: num(r.offerwall_id),
    wallName: str(r.wall_name),
    multiplier: num(r.multiplier),
    label: str(r.label),
    startsAt: iso(r.starts_at) ?? '',
    endsAt: iso(r.ends_at) ?? '',
    state: r.state === 'running' ? 'running' : r.state === 'scheduled' ? 'scheduled' : 'ended',
  }))
}

export async function createBoost(input: { wallId: number; multiplier: number; label?: string; startsAt: string; endsAt: string }) {
  await requireAdmin()
  const m = Number(input.multiplier)
  if (!Number.isFinite(m) || m <= 1 || m > 10) return { ok: false as const, error: 'The boost must be more than 1x and at most 10x' }
  const start = new Date(input.startsAt)
  const end = new Date(input.endsAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { ok: false as const, error: 'Pick a start and end time' }
  if (end <= start) return { ok: false as const, error: 'The end must be after the start' }
  if (end <= new Date()) return { ok: false as const, error: 'The end time has already passed' }
  await db.execute(sql`
    insert into "offerwall_boost" ("offerwall_id", "multiplier", "label", "starts_at", "ends_at")
    values (${Math.max(0, input.wallId)}, ${m.toFixed(2)}, ${input.label?.trim() || null}, ${start.toISOString()}, ${end.toISOString()})`)
  revalidatePath('/dashboard/offerwalls')
  return { ok: true as const }
}

export async function endBoost(id: number) {
  await requireAdmin()
  await db.execute(sql`update "offerwall_boost" set "ends_at" = now() where "id" = ${id} and "ends_at" > now()`)
  await db.execute(sql`update "offerwall_boost" set "starts_at" = "ends_at" where "id" = ${id} and "starts_at" > "ends_at"`)
  revalidatePath('/dashboard/offerwalls')
  return { ok: true as const }
}

// ===================================================================== reward postbacks

export interface RewardPostbackRow {
  id: number
  wallId: number
  wallName: string | null
  conversionId: number | null
  clickId: string | null
  userId: string | null
  url: string | null
  status: string
  response: string | null
  attempts: number
  createdAt: string
  lastAttemptAt: string
}

export interface RewardPostbackData {
  rows: RewardPostbackRow[]
  stats: { sent24h: number; failed24h: number; sent7d: number; failed7d: number }
  wallsWithoutUrl: { id: number; name: string }[]
}

export async function getRewardPostbacks(opts: { wallId?: number | null; status?: 'sent' | 'failed' | null } = {}): Promise<RewardPostbackData> {
  await requireAdmin()
  const wallId = opts.wallId ?? null
  const [list, stats, missing] = await Promise.all([
    db.execute(sql`
      select l.*, w."name" as wall_name from "offerwall_postback_log" l left join "offerwall" w on w."id" = l."offerwall_id"
      where ${wallId !== null ? sql`l."offerwall_id" = ${wallId}` : sql`true`}
        and ${opts.status ? sql`l."status" = ${opts.status}` : sql`true`}
      order by l."created_at" desc limit 150`),
    db.execute(sql`
      select
        count(*) filter (where "status" = 'sent' and "created_at" > now() - interval '24 hours')::int as s24,
        count(*) filter (where "status" = 'failed' and "created_at" > now() - interval '24 hours')::int as f24,
        count(*) filter (where "status" = 'sent')::int as s7,
        count(*) filter (where "status" = 'failed')::int as f7
      from "offerwall_postback_log"
      where "created_at" > now() - interval '7 days' and ${wallId !== null ? sql`"offerwall_id" = ${wallId}` : sql`true`}`),
    db
      .select({ id: offerwall.id, name: offerwall.name, url: offerwall.postbackUrl, active: offerwall.isActive })
      .from(offerwall)
      .where(wallId !== null ? eq(offerwall.id, wallId) : sql`true`),
  ])
  const s = rowsOf(stats)[0] ?? {}
  return {
    rows: rowsOf(list).map((r) => ({
      id: num(r.id),
      wallId: num(r.offerwall_id),
      wallName: str(r.wall_name),
      conversionId: r.conversion_id === null ? null : num(r.conversion_id),
      clickId: str(r.click_id),
      userId: str(r.user_id),
      url: str(r.url),
      status: String(r.status),
      response: str(r.response),
      attempts: num(r.attempts),
      createdAt: iso(r.created_at) ?? '',
      lastAttemptAt: iso(r.last_attempt_at) ?? '',
    })),
    stats: { sent24h: num(s.s24), failed24h: num(s.f24), sent7d: num(s.s7), failed7d: num(s.f7) },
    wallsWithoutUrl: missing.filter((w) => w.active && !w.url?.trim()).map((w) => ({ id: w.id, name: w.name })),
  }
}

async function resendOne(id: number): Promise<{ id: number; status: 'sent' | 'failed'; response: string } | null> {
  const r = rowsOf(await db.execute(sql`select "id", "url" from "offerwall_postback_log" where "id" = ${id}`))[0]
  if (!r?.url) return null
  let status: 'sent' | 'failed' = 'failed'
  let response = ''
  try {
    const res = await fetch(String(r.url), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
      headers: { 'User-Agent': 'OfferZoro-Offerwall-Postback/1.0' },
    })
    status = res.ok ? 'sent' : 'failed'
    response = `HTTP ${res.status}`
  } catch (error) {
    response = error instanceof Error ? error.message : 'Request failed'
  }
  await db.execute(sql`
    update "offerwall_postback_log"
    set "status" = ${status}, "response" = ${response.slice(0, 500)}, "attempts" = "attempts" + 1, "last_attempt_at" = now()
    where "id" = ${id}`)
  return { id, status, response }
}

export async function resendRewardPostback(id: number) {
  await requireAdmin()
  const r = await resendOne(id)
  if (!r) return { ok: false as const, error: 'Nothing to resend' }
  return { ok: true as const, ...r }
}

export async function resendFailedRewardPostbacks(wallId?: number | null) {
  await requireAdmin()
  const ids = rowsOf(
    await db.execute(sql`
      select "id" from "offerwall_postback_log"
      where "status" = 'failed' and "created_at" > now() - interval '7 days'
        and ${wallId ? sql`"offerwall_id" = ${wallId}` : sql`true`}
      order by "created_at" asc limit 25`),
  ).map((r) => num(r.id))
  let sent = 0
  let failed = 0
  for (let i = 0; i < ids.length; i += 5) {
    const results = await Promise.all(ids.slice(i, i + 5).map((id) => resendOne(id)))
    for (const r of results) {
      if (r?.status === 'sent') sent++
      else failed++
    }
  }
  return { ok: true as const, tried: ids.length, sent, failed }
}

export async function getWallOptions(): Promise<{ id: number; name: string; publisher: string | null }[]> {
  await requireAdmin()
  const rows = await db
    .select({ id: offerwall.id, name: offerwall.name, publisher: affiliate.name })
    .from(offerwall)
    .leftJoin(affiliate, eq(offerwall.affiliateId, affiliate.id))
  return rows.sort((a, b) => a.name.localeCompare(b.name))
}
