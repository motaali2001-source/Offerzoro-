'use server'

import { auth } from '@/lib/auth'
import { getRequestSession } from '@/lib/session'
import { db } from '@/lib/db'
import { affiliate, conversion, click, publisherRiskReview, user } from '@/lib/db/schema'
import { and, desc, eq, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { computeRisk, levelForScore, type RiskLevel, type RiskResult } from '@/lib/fraud-risk'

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
  totalClicks: number
  totalConversions: number
  approvedConversions: number
  rejectedConversions: number
  pendingConversions: number
  distinctIps: number
  distinctCountries: number
  totalPayout: number
  risk: RiskResult
  review: {
    status: string
    assignee: string | null
    reviewedBy: string | null
    reviewedAt: string | null
    notes: RiskNote[]
  }
}

// Aggregate all the raw signals per affiliate in a few grouped queries, then
// score them in-process with the transparent engine.
async function buildProfiles(): Promise<PublisherRiskProfile[]> {
  const affiliates = await db
    .select({
      id: affiliate.id,
      visibleAffId: affiliate.visibleAffId,
      name: affiliate.name,
      email: affiliate.email,
      status: affiliate.status,
      createdAt: affiliate.createdAt,
    })
    .from(affiliate)

  if (affiliates.length === 0) return []

  // Per-affiliate conversion aggregates.
  const convAgg = await db.execute(sql`
    SELECT "affiliateId",
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
      COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
      COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
      COUNT(DISTINCT "ipAddress")::int AS distinct_ips,
      COUNT(DISTINCT country)::int AS distinct_countries,
      COALESCE(SUM(payout), 0)::float AS total_payout
    FROM conversion
    GROUP BY "affiliateId"
  `)

  // Top single-IP conversion count per affiliate (for concentration share).
  const topIpAgg = await db.execute(sql`
    SELECT "affiliateId", MAX(cnt)::int AS top_ip
    FROM (
      SELECT "affiliateId", "ipAddress", COUNT(*)::int AS cnt
      FROM conversion
      WHERE "ipAddress" IS NOT NULL
      GROUP BY "affiliateId", "ipAddress"
    ) t
    GROUP BY "affiliateId"
  `)

  // Click totals + peak-hour concentration per affiliate.
  const clickAgg = await db.execute(sql`
    SELECT "affiliateId",
      SUM(cnt)::int AS total_clicks,
      MAX(cnt)::int AS peak_hour
    FROM (
      SELECT "affiliateId", date_trunc('hour', "createdAt") AS hr, COUNT(*)::int AS cnt
      FROM click
      GROUP BY "affiliateId", hr
    ) t
    GROUP BY "affiliateId"
  `)

  // Fast conversions: click seen < 20s before the conversion.
  const fastAgg = await db.execute(sql`
    SELECT c."affiliateId",
      COUNT(*)::int AS fast
    FROM conversion c
    JOIN click k ON k."clickId" = c."clickId"
    WHERE c."createdAt" - k."createdAt" < interval '20 seconds'
    GROUP BY c."affiliateId"
  `)

  const rows = (r: any) => (Array.isArray(r) ? r : r?.rows || [])
  const convMap = new Map<number, any>(rows(convAgg).map((r: any) => [Number(r.affiliateId), r]))
  const topIpMap = new Map<number, number>(rows(topIpAgg).map((r: any) => [Number(r.affiliateId), Number(r.top_ip)]))
  const clickMap = new Map<number, any>(rows(clickAgg).map((r: any) => [Number(r.affiliateId), r]))
  const fastMap = new Map<number, number>(rows(fastAgg).map((r: any) => [Number(r.affiliateId), Number(r.fast)]))

  const reviews = await db.select().from(publisherRiskReview)
  const reviewMap = new Map<number, typeof reviews[number]>(reviews.map((r) => [r.affiliateId, r]))

  const now = Date.now()

  return affiliates.map((a) => {
    const conv = convMap.get(a.id)
    const clk = clickMap.get(a.id)
    const totalConversions = Number(conv?.total || 0)
    const totalClicks = Number(clk?.total_clicks || 0)
    const totalPayout = Number(conv?.total_payout || 0)
    const distinctIps = Number(conv?.distinct_ips || 0)
    const topIp = Number(topIpMap.get(a.id) || 0)
    const peakHour = Number(clk?.peak_hour || 0)
    const fast = Number(fastMap.get(a.id) || 0)
    const accountAgeDays = Math.max(0, Math.floor((now - new Date(a.createdAt).getTime()) / 86400000))

    const risk = computeRisk({
      totalClicks,
      totalConversions,
      approvedConversions: Number(conv?.approved || 0),
      rejectedConversions: Number(conv?.rejected || 0),
      pendingConversions: Number(conv?.pending || 0),
      distinctIps,
      distinctCountries: Number(conv?.distinct_countries || 0),
      topIpShare: totalConversions > 0 ? topIp / totalConversions : 0,
      peakHourClickShare: totalClicks > 0 ? peakHour / totalClicks : 0,
      fastConversionShare: totalConversions > 0 ? fast / totalConversions : 0,
      accountAgeDays,
      totalPayout,
    })

    const review = reviewMap.get(a.id)

    return {
      affiliateId: a.id,
      visibleAffId: a.visibleAffId,
      name: a.name,
      email: a.email,
      status: a.status,
      accountAgeDays,
      totalClicks,
      totalConversions,
      approvedConversions: Number(conv?.approved || 0),
      rejectedConversions: Number(conv?.rejected || 0),
      pendingConversions: Number(conv?.pending || 0),
      distinctIps,
      distinctCountries: Number(conv?.distinct_countries || 0),
      totalPayout,
      risk,
      review: {
        status: review?.status || 'open',
        assignee: review?.assignee || null,
        reviewedBy: review?.reviewedBy || null,
        reviewedAt: review?.reviewedAt ? new Date(review.reviewedAt).toISOString() : null,
        notes: (review?.notes as RiskNote[]) || [],
      },
    }
  })
}

export interface RiskDashboard {
  profiles: PublisherRiskProfile[]
  summary: {
    total: number
    high: number
    medium: number
    low: number
    openCases: number
    avgScore: number
    flaggedPayout: number
  }
  distribution: { level: RiskLevel; count: number }[]
}

export async function getRiskDashboard(): Promise<RiskDashboard> {
  await requireAdmin()
  const profiles = (await buildProfiles()).sort((a, b) => b.risk.score - a.risk.score)

  const high = profiles.filter((p) => p.risk.level === 'high').length
  const medium = profiles.filter((p) => p.risk.level === 'medium').length
  const low = profiles.filter((p) => p.risk.level === 'low').length
  const openCases = profiles.filter((p) => ['open', 'investigating'].includes(p.review.status) && p.risk.level !== 'low').length
  const avgScore = profiles.length ? Math.round(profiles.reduce((s, p) => s + p.risk.score, 0) / profiles.length) : 0
  const flaggedPayout = profiles.filter((p) => p.risk.level === 'high').reduce((s, p) => s + p.totalPayout, 0)

  return {
    profiles,
    summary: { total: profiles.length, high, medium, low, openCases, avgScore, flaggedPayout },
    distribution: [
      { level: 'high', count: high },
      { level: 'medium', count: medium },
      { level: 'low', count: low },
    ],
  }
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
