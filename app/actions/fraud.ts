'use server'

import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { affiliate, conversion, click, publisherRiskReview, user } from '@/lib/db/schema'
import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { computeRisk, FAST_SECONDS, levelForScore, type RiskInput, type RiskResult } from '@/lib/fraud-risk'

async function requireAdmin() {
  const session = await getRequestSession()
  if (!session?.user) throw new Error('Unauthorized')
  const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, session.user.id))
  if (u?.role !== 'admin') throw new Error('Unauthorized')
  return session.user
}

export interface RiskNote {
  id: string
  author: string
  message: string
  createdAt: string
}

export interface PublisherRiskProfile {
  affiliateId: number
  visibleAffId: string | null
  name: string
  email: string
  status: string // affiliate account status
  accountAgeDays: number
  metrics: {
    clicks: number
    uniqueIps: number
    topIpShare: number | null
    conversions: number
    approved: number
    reversed: number
    rejected: number
    cr: number | null
    fastShare: number | null
    medianSeconds: number | null
    earnings: number
  }
  risk: RiskResult
  review: {
    status: string
    assignee: string | null
    reviewedBy: string | null
    reviewedAt: string | null
    notes: RiskNote[]
  }
}

/** Signals look at the last 30 days of each publisher's traffic. */
const RISK_WINDOW_DAYS = 30

const rowsOf = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const num = (v: unknown) => {
  const x = typeof v === 'number' ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}

async function buildProfiles(onlyAffiliateId?: number): Promise<{ profiles: PublisherRiskProfile[]; networkCr: number }> {
  const since = new Date(Date.now() - RISK_WINDOW_DAYS * 86400000)
  const only = onlyAffiliateId ? sql`and "affiliateId" = ${onlyAffiliateId}` : sql``

  const affiliates = await db
    .select({ id: affiliate.id, visibleAffId: affiliate.visibleAffId, name: affiliate.name, email: affiliate.email, status: affiliate.status, createdAt: affiliate.createdAt })
    .from(affiliate)
    .where(onlyAffiliateId ? eq(affiliate.id, onlyAffiliateId) : undefined)
  if (affiliates.length === 0) return { profiles: [], networkCr: 0 }

  const [clickAgg, convAgg, speedAgg, network] = await Promise.all([
    // The publisher's clicks (tracking links + offerwalls): IP spread and bursts.
    db.execute(sql`
      with clicks as (
        select "affiliateId" as aff, "ipAddress" as ip, "createdAt" as at from click where "createdAt" >= ${since} ${only}
        union all
        select w."affiliateId" as aff, k."ipAddress" as ip, k."createdAt" as at
        from offerwall_click k join offerwall w on w.id = k."offerwallId"
        where k."createdAt" >= ${since} ${onlyAffiliateId ? sql`and w."affiliateId" = ${onlyAffiliateId}` : sql``}
      ), per_ip as (
        select aff, ip, count(*) as n from clicks where ip is not null and ip <> '' group by 1, 2
      ), per_hour as (
        select aff, date_trunc('hour', at) as h, count(*) as n from clicks group by 1, 2
      )
      select c.aff,
        count(*)::int as clicks,
        (select count(*) from per_ip p where p.aff = c.aff)::int as unique_ips,
        coalesce((select max(n) from per_ip p where p.aff = c.aff), 0)::int as top_ip,
        coalesce((select max(n) from per_hour h where h.aff = c.aff), 0)::int as peak_hour
      from clicks c group by c.aff
    `),
    db.execute(sql`
      select "affiliateId" as aff,
        count(*) filter (where status in ('approved', 'pending', 'chargeback'))::int as conversions,
        count(*) filter (where status = 'approved')::int as approved,
        count(*) filter (where status = 'chargeback')::int as reversed,
        count(*) filter (where status = 'rejected')::int as rejected,
        coalesce(sum(payout::numeric) filter (where status = 'approved'), 0) as earnings
      from conversion
      where "createdAt" >= ${since} and coalesce("externalOfferId", '') <> 'publisher-postback-test' ${only}
      group by 1
    `),
    // Seconds from the click to the conversion.
    db.execute(sql`
      with timed as (
        select c."affiliateId" as aff, extract(epoch from (c."createdAt" - coalesce(k."createdAt", w."createdAt"))) as secs
        from conversion c
        left join click k on k."clickId" = c."clickId"
        left join offerwall_click w on w."clickId" = c."clickId"
        where c."createdAt" >= ${since}
          and c.status in ('approved', 'pending', 'chargeback')
          and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
          and coalesce(k."createdAt", w."createdAt") is not null
          ${onlyAffiliateId ? sql`and c."affiliateId" = ${onlyAffiliateId}` : sql``}
      )
      select aff, count(*)::int as timed,
        count(*) filter (where secs < ${FAST_SECONDS})::int as fast,
        percentile_cont(0.5) within group (order by secs) as median
      from timed where secs >= 0 group by aff
    `),
    db.execute(sql`
      select
        (select count(*) from conversion where "createdAt" >= ${since} and status in ('approved', 'pending', 'chargeback')
           and coalesce("externalOfferId", '') <> 'publisher-postback-test')::float as conversions,
        ((select count(*) from click where "createdAt" >= ${since}) + (select count(*) from offerwall_click where "createdAt" >= ${since}))::float as clicks
    `),
  ])

  const clickMap = new Map(rowsOf(clickAgg).map((r) => [num(r.aff), r]))
  const convMap = new Map(rowsOf(convAgg).map((r) => [num(r.aff), r]))
  const speedMap = new Map(rowsOf(speedAgg).map((r) => [num(r.aff), r]))
  const net = rowsOf(network)[0] ?? {}
  const networkCr = num(net.clicks) > 0 ? num(net.conversions) / num(net.clicks) : 0

  const reviews = await db
    .select()
    .from(publisherRiskReview)
    .where(onlyAffiliateId ? eq(publisherRiskReview.affiliateId, onlyAffiliateId) : undefined)
  const reviewMap = new Map(reviews.map((r) => [r.affiliateId, r]))
  const now = Date.now()

  const profiles = affiliates.map((a): PublisherRiskProfile => {
    const k = clickMap.get(a.id)
    const c = convMap.get(a.id)
    const t = speedMap.get(a.id)
    const clicks = num(k?.clicks)
    const conversions = num(c?.conversions)
    const timed = num(t?.timed)
    const input: RiskInput = {
      clicks,
      uniqueIps: num(k?.unique_ips),
      topIpClicks: num(k?.top_ip),
      conversions,
      timedConversions: timed,
      fastConversions: num(t?.fast),
      medianSeconds: t?.median == null ? null : num(t.median),
      approved: num(c?.approved),
      reversed: num(c?.reversed),
      rejected: num(c?.rejected),
      peakHourClicks: num(k?.peak_hour),
      networkCr,
    }
    const review = reviewMap.get(a.id)
    return {
      affiliateId: a.id,
      visibleAffId: a.visibleAffId,
      name: a.name,
      email: a.email,
      status: a.status,
      accountAgeDays: Math.max(0, Math.floor((now - new Date(a.createdAt).getTime()) / 86400000)),
      metrics: {
        clicks,
        uniqueIps: input.uniqueIps,
        topIpShare: clicks > 0 ? input.topIpClicks / clicks : null,
        conversions,
        approved: input.approved,
        reversed: input.reversed,
        rejected: input.rejected,
        cr: clicks > 0 ? conversions / clicks : null,
        fastShare: timed > 0 ? input.fastConversions / timed : null,
        medianSeconds: input.medianSeconds,
        earnings: num(c?.earnings),
      },
      risk: computeRisk(input),
      review: {
        status: review?.status || 'open',
        assignee: review?.assignee || null,
        reviewedBy: review?.reviewedBy || null,
        reviewedAt: review?.reviewedAt ? new Date(review.reviewedAt).toISOString() : null,
        notes: (review?.notes as RiskNote[]) || [],
      },
    }
  })
  return { profiles, networkCr }
}

export interface RiskDashboard {
  profiles: PublisherRiskProfile[]
  networkCr: number
  windowDays: number
  summary: {
    total: number
    active: number
    high: number
    medium: number
    low: number
    openCases: number
  }
}

export async function getRiskDashboard(): Promise<RiskDashboard> {
  await requireAdmin()
  const { profiles, networkCr } = await buildProfiles()
  // Publishers with traffic first, riskiest on top.
  profiles.sort((a, b) => b.risk.score - a.risk.score || b.metrics.clicks - a.metrics.clicks)
  const high = profiles.filter((p) => p.risk.level === 'high').length
  const medium = profiles.filter((p) => p.risk.level === 'medium').length
  return {
    profiles,
    networkCr,
    windowDays: RISK_WINDOW_DAYS,
    summary: {
      total: profiles.length,
      active: profiles.filter((p) => p.metrics.clicks > 0 || p.metrics.conversions > 0).length,
      high,
      medium,
      low: profiles.length - high - medium,
      openCases: profiles.filter((p) => ['open', 'investigating'].includes(p.review.status) && p.risk.level !== 'low').length,
    },
  }
}

/** One publisher's risk, for their admin page. */
export async function getPublisherRisk(affiliateId: number): Promise<PublisherRiskProfile | null> {
  await requireAdmin()
  const { profiles } = await buildProfiles(affiliateId)
  return profiles[0] ?? null
}

async function upsertReview(affiliateId: number, patch: Partial<typeof publisherRiskReview.$inferInsert>, score?: number) {
  const [existing] = await db.select().from(publisherRiskReview).where(eq(publisherRiskReview.affiliateId, affiliateId))
  const base = {
    ...patch,
    updatedAt: new Date(),
    ...(score !== undefined ? { lastScore: score, lastLevel: levelForScore(score) } : {}),
  }
  if (existing) {
    await db.update(publisherRiskReview).set(base).where(eq(publisherRiskReview.affiliateId, affiliateId))
  } else {
    await db.insert(publisherRiskReview).values({ affiliateId, notes: [], ...base })
  }
}

export async function setReviewStatus(affiliateId: number, status: string, score?: number) {
  const admin = await requireAdmin()
  const allowed = ['open', 'investigating', 'cleared', 'flagged', 'false_positive']
  if (!allowed.includes(status)) throw new Error('Invalid status')
  await upsertReview(affiliateId, { status, reviewedBy: admin.id, reviewedAt: new Date() }, score)
  revalidatePath('/dashboard/fraud')
  return { success: true }
}

export async function assignReview(affiliateId: number, assignee: string | null) {
  const admin = await requireAdmin()
  await upsertReview(affiliateId, { assignee: assignee || admin.id })
  revalidatePath('/dashboard/fraud')
  return { success: true }
}

export async function addReviewNote(affiliateId: number, message: string) {
  const admin = await requireAdmin()
  const trimmed = message.trim()
  if (!trimmed) throw new Error('Note cannot be empty')
  const [existing] = await db.select().from(publisherRiskReview).where(eq(publisherRiskReview.affiliateId, affiliateId))
  const notes: RiskNote[] = ((existing?.notes as RiskNote[]) || []).slice()
  notes.push({
    id: crypto.randomUUID(),
    author: admin.name || admin.email || 'admin',
    message: trimmed,
    createdAt: new Date().toISOString(),
  })
  await upsertReview(affiliateId, { notes })
  revalidatePath('/dashboard/fraud')
  return { success: true }
}
