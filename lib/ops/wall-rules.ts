import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureOpsSchema } from "@/lib/ops/schema"

/** Admin rules for publishers' offerwalls. */
export interface WallRules {
  maxWalls: number
  minRate: number
  maxRate: number
  requireApproval: boolean
}

export const DEFAULT_WALL_RULES: WallRules = { maxWalls: 3, minRate: 1, maxRate: 1_000_000, requireApproval: false }

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d
}

export function normalizeWallRules(input: Partial<WallRules> | null | undefined): WallRules {
  const s = input ?? {}
  const minRate = clamp(s.minRate, 1, 1_000_000, DEFAULT_WALL_RULES.minRate)
  return {
    maxWalls: clamp(s.maxWalls, 1, 50, DEFAULT_WALL_RULES.maxWalls),
    minRate,
    maxRate: Math.max(minRate, clamp(s.maxRate, 1, 1_000_000, DEFAULT_WALL_RULES.maxRate)),
    requireApproval: typeof s.requireApproval === "boolean" ? s.requireApproval : DEFAULT_WALL_RULES.requireApproval,
  }
}

export async function getWallRules(): Promise<WallRules> {
  try {
    const raw = await readAppSetting("offerwall_rules")
    return normalizeWallRules(raw ? JSON.parse(raw) : null)
  } catch {
    return DEFAULT_WALL_RULES
  }
}

export async function saveWallRules(input: Partial<WallRules>): Promise<WallRules> {
  const r = normalizeWallRules(input)
  await writeAppSetting("offerwall_rules", JSON.stringify(r))
  return r
}

export type WallReviewStatus = "pending" | "approved" | "rejected" | "suspended"
export type WallReview = { status: WallReviewStatus; note: string | null; decidedAt: string | null } | null

const STATUSES: WallReviewStatus[] = ["pending", "approved", "rejected", "suspended"]
const toReview = (r: Record<string, unknown>): NonNullable<WallReview> => ({
  status: (STATUSES.includes(r.status as WallReviewStatus) ? r.status : "pending") as WallReviewStatus,
  note: (r.note as string | null) ?? null,
  decidedAt: r.decided_at ? new Date(String(r.decided_at)).toISOString() : null,
})

type Rows = { rows?: Record<string, unknown>[] }

export async function wallReview(offerwallId: number): Promise<WallReview> {
  await ensureOpsSchema()
  const r = ((await db.execute(sql`select "status", "note", "decided_at" from "offerwall_review" where "offerwall_id" = ${offerwallId}`)) as Rows).rows?.[0]
  return r ? toReview(r) : null
}

/** Reviews for many walls at once (walls without a row have none). */
export async function wallReviews(ids: number[]): Promise<Map<number, NonNullable<WallReview>>> {
  const map = new Map<number, NonNullable<WallReview>>()
  if (!ids.length) return map
  await ensureOpsSchema()
  const list = ((await db.execute(sql`select "offerwall_id", "status", "note", "decided_at" from "offerwall_review" where "offerwall_id" = any(${sql.param(ids)}::int[])`)) as Rows).rows ?? []
  for (const r of list) map.set(Number(r.offerwall_id), toReview(r))
  return map
}

/** Whether the publisher may switch this wall on themselves. */
export function publisherCanGoLive(review: WallReview): boolean {
  return !review || review.status === "approved"
}

export async function setWallReview(offerwallId: number, status: WallReviewStatus, actor: { userId: string; name: string } | null, note?: string | null) {
  await ensureOpsSchema()
  await db.execute(sql`
    insert into "offerwall_review" ("offerwall_id", "status", "note", "decided_by", "decided_by_name", "decided_at")
    values (${offerwallId}, ${status}, ${note ?? null}, ${actor?.userId ?? null}, ${actor?.name ?? null}, now())
    on conflict ("offerwall_id") do update set "status" = excluded."status", "note" = excluded."note",
      "decided_by" = excluded."decided_by", "decided_by_name" = excluded."decided_by_name", "decided_at" = now()
  `)
}

/** Counts walls waiting for an admin. */
export async function pendingWallCount(): Promise<number> {
  try {
    await ensureOpsSchema()
    const r = ((await db.execute(sql`select count(*)::int as n from "offerwall_review" where "status" = 'pending'`)) as Rows).rows?.[0]
    return Number(r?.n ?? 0)
  } catch {
    return 0
  }
}
