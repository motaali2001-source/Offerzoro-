'use server'

import { requirePermission } from "@/lib/ops/access"
import { and as andOp, desc, eq, eq as eqOp, gte, inArray as inArr, sql as sqlOp } from 'drizzle-orm'
import { db } from '@/lib/db'
import { affiliate, click, offer, offerwall, offerwallClick, conversion as conversionTable, offer as offerTable, affiliate as affiliateTable } from '@/lib/db/schema'
import { ensureConversionColumns } from '@/lib/db/ensure-schema'
import { isAdmin } from '@/lib/auth-utils'
import { getInboundPostbackToken } from '@/lib/settings'
import { processPostback, type PostbackPlan, type Outcome } from '@/lib/postback/inbound'
import { ensurePostbackLog, postbackLogStats, readPostbackLog, writePostbackLog, type PostbackLogRow } from '@/lib/postback/log'
import { outboundSummary, retryOutbound, type OutboundSummary } from '@/lib/postback/outbound'

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Unauthorized')
}

function siteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
    'https://offerzoro.com'
  return raw.replace(/\/+$/, '')
}

export interface RecentClick {
  kind: 'link' | 'offerwall'
  clickId: string
  createdAt: string
  publisher: string
  offer: string
  publisherClickId: string | null
  subs: (string | null)[]
}

export interface PostbackOverview {
  site: string
  token: string
  stats: Awaited<ReturnType<typeof postbackLogStats>>
  log: PostbackLogRow[]
  networks: { name: string; slug: string; url: string; active: boolean }[]
  recentClicks: RecentClick[]
}

export async function getPostbackOverview(): Promise<PostbackOverview> {
  await requireAdmin()
  const site = siteUrl()
  const [token, stats, log, networks, links, walls] = await Promise.all([
    getInboundPostbackToken(),
    postbackLogStats(),
    readPostbackLog({ limit: 150 }),
    Promise.resolve([] as { name: string; slug: string; token: string; active: boolean }[]),
    db
      .select({
        clickId: click.clickId,
        createdAt: click.createdAt,
        aff: affiliate.visibleAffId,
        affName: affiliate.name,
        offer: offer.name,
        pcid: click.publisherClickId,
        s1: click.subId1,
        s2: click.subId2,
        s3: click.subId3,
        s4: click.subId4,
        s5: click.subId5,
      })
      .from(click)
      .leftJoin(affiliate, eq(click.affiliateId, affiliate.id))
      .leftJoin(offer, eq(click.offerId, offer.id))
      .orderBy(desc(click.createdAt))
      .limit(8),
    db
      .select({
        clickId: offerwallClick.clickId,
        createdAt: offerwallClick.createdAt,
        wall: offerwall.name,
        offer: offer.name,
        s1: offerwallClick.subId1,
        s2: offerwallClick.subId2,
        s3: offerwallClick.subId3,
        s4: offerwallClick.subId4,
        s5: offerwallClick.subId5,
        user: offerwallClick.externalUserId,
      })
      .from(offerwallClick)
      .leftJoin(offerwall, eq(offerwallClick.offerwallId, offerwall.id))
      .leftJoin(offer, eq(offerwallClick.offerId, offer.id))
      .orderBy(desc(offerwallClick.createdAt))
      .limit(6),
  ])

  const recentClicks: RecentClick[] = [
    ...links.map((r) => ({
      kind: 'link' as const,
      clickId: r.clickId,
      createdAt: r.createdAt.toISOString(),
      publisher: r.aff || r.affName || 'Unknown',
      offer: r.offer || 'Unknown offer',
      publisherClickId: r.pcid,
      subs: [r.s1, r.s2, r.s3, r.s4, r.s5],
    })),
    ...walls.map((r) => ({
      kind: 'offerwall' as const,
      clickId: r.clickId,
      createdAt: r.createdAt.toISOString(),
      publisher: r.wall ? `${r.wall} · user ${r.user}` : `user ${r.user}`,
      offer: r.offer || 'Unknown offer',
      publisherClickId: null,
      subs: [r.s1, r.s2, r.s3, r.s4, r.s5],
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10)

  return {
    site,
    token,
    stats,
    log,
    networks: networks.map((n) => ({
      name: n.name,
      slug: n.slug,
      active: n.active,
      url: `${site}/api/networks/${n.slug}/postback?token=${n.token}&click_id={click_id}&payout={payout}&txid={txid}&status={status}`,
    })),
    recentClicks,
  }
}

export async function getPostbackLog(outcome?: string | null): Promise<PostbackLogRow[]> {
  await requireAdmin()
  return readPostbackLog({ limit: 150, outcome: outcome || null })
}

export interface PostbackTestResult {
  ok: boolean
  error?: string
  tokenOk: boolean | null
  endpoint: string | null
  outcome?: Outcome
  plan?: PostbackPlan
  summary?: string
}

/**
 * Read a postback URL exactly as a network would fire it and show what
 * OfferZoro would do with it. Nothing is written and nothing is sent.
 */
export async function testPostbackUrl(input: string): Promise<PostbackTestResult> {
  await requireAdmin()
  const raw = input.trim()
  if (!raw) return { ok: false, error: 'Paste a postback URL first', tokenOk: null, endpoint: null }

  let url: URL
  try {
    url = new URL(raw.startsWith('http') ? raw : `${siteUrl()}${raw.startsWith('/') ? '' : '/'}${raw}`)
  } catch {
    return { ok: false, error: "That doesn't look like a URL", tokenOk: null, endpoint: null }
  }

  const path = url.pathname.replace(/\/+$/, '')
  const sp = url.searchParams
  const token = sp.get('token') || sp.get('key') || sp.get('secret')
  let tokenOk: boolean | null = null
  const networkSlug: string | null = null

  if (['/api/postback', '/api/track/postback', '/api/offerwall/postback'].includes(path)) {
    tokenOk = !!token && token === (await getInboundPostbackToken())
  } else {
    return {
      ok: false,
      error: 'This is not an OfferZoro postback URL. It should go to /api/postback.',
      tokenOk: null,
      endpoint: path,
    }
  }

  const result = await processPostback(sp, { source: 'test', networkSlug, dryRun: true })
  if (!result.plan) return { ok: false, error: 'Could not read this postback', tokenOk, endpoint: path }
  return {
    ok: true,
    tokenOk,
    endpoint: path,
    outcome: result.outcome,
    plan: result.plan,
    summary: String(result.body.match ?? ''),
  }
}

// ============================================================ repair

export interface RepairItem {
  kind: 'correct' | 'replay'
  conversionId: number | null
  status: string
  offer: string
  publisher: string
  oldPayout: number | null
  newPayout: number
  newRevenue: number
  key: string
  query?: string
}

export interface RepairPreview {
  days: number
  corrections: { pending: RepairItem[]; approved: RepairItem[] }
  replays: RepairItem[]
  totals: { pendingDelta: number; approvedDelta: number; replayPayout: number }
}

const round4 = (n: number) => Math.round(n * 10000) / 10000

/**
 * Find conversions recorded at the wrong amount (milestones paid the whole
 * offer, sub-cent payouts rounded to cents) and milestone postbacks that were
 * dropped as duplicates. Every amount is recomputed from what the network
 * itself sent, with today's rules. Nothing is changed.
 */
async function buildRepair(days: number): Promise<RepairPreview> {
  await ensureConversionColumns()
  await ensurePostbackLog()
  const since = new Date(Date.now() - days * 86400_000)

  const rows = await db
    .select({
      id: conversionTable.id,
      status: conversionTable.status,
      revenue: conversionTable.revenue,
      payout: conversionTable.payout,
      raw: conversionTable.rawPostback,
      offerName: conversionTable.offerName,
      offerId: conversionTable.offerId,
      affiliateId: conversionTable.affiliateId,
    })
    .from(conversionTable)
    .where(andOp(gte(conversionTable.createdAt, since), inArr(conversionTable.status, ['pending', 'approved']), sqlOp`${conversionTable.rawPostback} is not null`))
    .limit(2000)

  const affIds = [...new Set(rows.map((r) => r.affiliateId).filter(Boolean))]
  const affs = affIds.length
    ? await db.select({ id: affiliateTable.id, code: affiliateTable.visibleAffId, name: affiliateTable.name }).from(affiliateTable).where(inArr(affiliateTable.id, affIds))
    : []
  const affName = (id: number) => {
    const a = affs.find((x) => x.id === id)
    return a ? `${a.name ?? ''}${a.code ? ` · ${a.code}` : ''}`.trim() : id ? `#${id}` : 'Unmatched'
  }

  const pending: RepairItem[] = []
  const approved: RepairItem[] = []
  for (const r of rows) {
    const res = await processPostback(new URLSearchParams(r.raw ?? ''), { source: 'test', dryRun: true })
    const plan = res.plan
    if (!plan || plan.intent !== 'credit') continue
    // Only this conversion's own postback; a mismatch means it belongs elsewhere.
    if (plan.existingConversion && plan.existingConversion.id !== r.id) continue
    if (plan.offer && r.offerId && plan.offer.id !== r.offerId) continue
    const oldRevenue = Number(r.revenue ?? 0)
    if (Math.abs(round4(plan.grossRevenue) - round4(oldRevenue)) < 0.0001) continue
    const item: RepairItem = {
      kind: 'correct',
      conversionId: r.id,
      status: r.status,
      offer: r.offerName || plan.offer?.name || `Offer #${r.offerId}`,
      publisher: affName(r.affiliateId),
      oldPayout: Number(r.payout ?? 0),
      newPayout: round4(plan.publisherPayout),
      newRevenue: round4(plan.grossRevenue),
      key: `c${r.id}`,
    }
    ;(r.status === 'approved' ? approved : pending).push(item)
  }

  // Milestones dropped as duplicates: replay them through today's rules.
  const dupes = (
    await db.execute(sqlOp`
      select "query" from "postback_log"
      where "outcome" = 'duplicate' and "created_at" >= ${since.toISOString()} and "query" is not null
      order by "created_at" asc limit 1000`)
  ).rows as { query: string }[]
  const replays: RepairItem[] = []
  const seen = new Set<string>()
  for (const d of dupes) {
    const res = await processPostback(new URLSearchParams(d.query), { source: 'test', dryRun: true })
    const plan = res.plan
    if (!plan || res.outcome !== 'recorded') continue
    const key = `${plan.clickId ?? ''}|${plan.transactionId ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    // Recorded before milestones had their own key? Then it isn't missing.
    const q = new URLSearchParams(d.query)
    const rawTxid = ['txid', 'txn_id', 'transaction_id', 'transactionid', 'trans_id', 'order_id', 'conversion_id', 'lead_id']
      .map((k) => q.get(k))
      .find((v) => v && v.trim())
    if (plan.clickId && rawTxid) {
      const [already] = await db
        .select({ id: conversionTable.id })
        .from(conversionTable)
        .where(andOp(eqOp(conversionTable.clickId, plan.clickId), inArr(conversionTable.transactionId, [rawTxid, plan.transactionId ?? rawTxid])))
        .limit(1)
      if (already) continue
    }
    replays.push({
      kind: 'replay',
      conversionId: null,
      status: plan.status,
      offer: plan.offer?.name || 'Offer',
      publisher: plan.affiliate ? `${plan.affiliate.name ?? ''}${plan.affiliate.visibleAffId ? ` · ${plan.affiliate.visibleAffId}` : ''}`.trim() : 'Unmatched',
      oldPayout: null,
      newPayout: round4(plan.publisherPayout),
      newRevenue: round4(plan.grossRevenue),
      key,
      query: d.query,
    })
  }

  const sum = (xs: RepairItem[], f: (x: RepairItem) => number) => round4(xs.reduce((s, x) => s + f(x), 0))
  return {
    days,
    corrections: { pending, approved },
    replays,
    totals: {
      pendingDelta: sum(pending, (x) => x.newPayout - (x.oldPayout ?? 0)),
      approvedDelta: sum(approved, (x) => x.newPayout - (x.oldPayout ?? 0)),
      replayPayout: sum(replays, (x) => x.newPayout),
    },
  }
}

export async function previewPostbackRepair(days = 14): Promise<RepairPreview> {
  await requireAdmin()
  const d = Math.min(Math.max(Math.round(days), 1), 60)
  const preview = await buildRepair(d)
  // Don't send queries to the browser.
  return { ...preview, replays: preview.replays.map(({ query: _q, ...x }) => x) }
}

export interface RepairResult {
  corrected: number
  replayed: number
  stillDuplicate: number
  delta: number
}

/**
 * Apply the repair: correct amounts (and the publishers' balances by the
 * difference), then record the dropped milestones. Approved conversions are
 * only changed when asked, since that money may already be withdrawable.
 */
export async function applyPostbackRepair(input: { days: number; includeApproved: boolean }): Promise<RepairResult> {
  await requirePermission("offers.manage")
  await requireAdmin()
  const d = Math.min(Math.max(Math.round(input.days), 1), 60)
  const plan = await buildRepair(d)
  const items = [...plan.corrections.pending, ...(input.includeApproved ? plan.corrections.approved : [])]

  let corrected = 0
  let delta = 0
  for (const item of items) {
    const changed = await db.transaction(async (tx) => {
      await tx.execute(sqlOp`select pg_advisory_xact_lock(hashtext(${`repair:${item.conversionId}`}))`)
      const [c] = await tx
        .select({
          id: conversionTable.id,
          status: conversionTable.status,
          revenue: conversionTable.revenue,
          payout: conversionTable.payout,
          publisherEarned: conversionTable.publisherEarned,
          affiliateId: conversionTable.affiliateId,
          offerId: conversionTable.offerId,
        })
        .from(conversionTable)
        .where(eqOp(conversionTable.id, item.conversionId!))
        .limit(1)
      if (!c || c.status !== item.status) return null
      const oldPayout = Number(c.payout ?? 0)
      const oldRevenue = Number(c.revenue ?? 0)
      const dPay = round4(item.newPayout - oldPayout)
      const dRev = round4(item.newRevenue - oldRevenue)
      if (Math.abs(dRev) < 0.0001 && Math.abs(dPay) < 0.0001) return null
      await tx
        .update(conversionTable)
        .set({
          revenue: item.newRevenue.toFixed(4),
          payout: item.newPayout.toFixed(4),
          ...(c.publisherEarned !== null ? { publisherEarned: item.newPayout.toFixed(4) } : {}),
          updatedAt: new Date(),
        })
        .where(eqOp(conversionTable.id, c.id))
      if (c.affiliateId && Math.abs(dPay) >= 0.0001) {
        await tx
          .update(affiliateTable)
          .set(
            c.status === 'approved'
              ? {
                  balance: sqlOp`COALESCE(${affiliateTable.balance}, 0) + ${dPay}`,
                  approvedBalance: sqlOp`COALESCE(${affiliateTable.approvedBalance}, 0) + ${dPay}`,
                  totalEarnings: sqlOp`COALESCE(${affiliateTable.totalEarnings}, 0) + ${dPay}`,
                }
              : {
                  pendingBalance: sqlOp`GREATEST(COALESCE(${affiliateTable.pendingBalance}, 0) + ${dPay}, 0)`,
                  totalEarnings: sqlOp`GREATEST(COALESCE(${affiliateTable.totalEarnings}, 0) + ${dPay}, 0)`,
                },
          )
          .where(eqOp(affiliateTable.id, c.affiliateId))
      }
      if (c.offerId && Math.abs(dRev) >= 0.0001) {
        await tx
          .update(offerTable)
          .set({ totalRevenue: sqlOp`GREATEST(COALESCE(${offerTable.totalRevenue}, 0) + ${dRev}, 0)` })
          .where(eqOp(offerTable.id, c.offerId))
      }
      return { dPay, oldPayout }
    })
    if (changed) {
      corrected++
      delta = round4(delta + changed.dPay)
      await writePostbackLog({
        source: 'repair',
        query: null,
        ip: null,
        outcome: 'repaired',
        matchedBy: null,
        message: `Conversion #${item.conversionId}: payout $${changed.oldPayout.toFixed(4)} -> $${item.newPayout.toFixed(4)} (${item.offer})`,
        conversionId: item.conversionId,
        affiliateId: null,
        clickId: null,
        httpStatus: 200,
      })
    }
  }

  let replayed = 0
  let stillDuplicate = 0
  for (const r of plan.replays) {
    const res = await processPostback(new URLSearchParams(r.query ?? ''), { source: 'replay' })
    if (res.outcome === 'recorded') replayed++
    else stillDuplicate++
  }

  return { corrected, replayed, stillDuplicate, delta }
}

// ==================== OUTBOUND (publisher and reward postbacks) ====================

/** What OfferZoro is sending to publishers: waiting, retrying, failed, sent. */
export async function getOutboundPostbacks(): Promise<OutboundSummary> {
  await requireAdmin()
  return outboundSummary()
}

/** Send failed or waiting postbacks again now (all, or the given jobs). */
export async function retryOutboundPostbacks(jobIds?: number[]): Promise<{ sent: number; retrying: number; failed: number; skipped: number; summary: OutboundSummary }> {
  await requirePermission("offers.manage")
  await requireAdmin()
  const outcomes = await retryOutbound(jobIds?.filter((id) => Number.isInteger(id) && id > 0))
  const count = (status: string) => outcomes.filter((o) => o.status === status).length
  return { sent: count('sent'), retrying: count('retry'), failed: count('failed'), skipped: count('skipped'), summary: await outboundSummary() }
}
