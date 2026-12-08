import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureOpsSchema } from "@/lib/ops/schema"

/**
 * Publisher levels. A publisher's level comes from approved earnings: the
 * best of last month's total and this month's so far (months in India
 * time, like payouts). Reaching a level this month counts at once and
 * holds through next month. Each level adds a bonus % to every conversion
 * the publisher earns (never above what the network paid for it).
 * Admins set names, thresholds and bonuses, can turn the program off, and
 * can pin a publisher to a level.
 */

export interface LevelDef {
  key: string
  name: string
  /** Monthly approved earnings (USD) needed. The first level is always 0. */
  min: number
  /** Extra % on each conversion's publisher payout. */
  bonus: number
}

export interface LevelsConfig {
  enabled: boolean
  levels: LevelDef[]
}

export const DEFAULT_LEVELS: LevelDef[] = [
  { key: "starter", name: "Starter", min: 0, bonus: 0 },
  { key: "bronze", name: "Bronze", min: 100, bonus: 0.5 },
  { key: "silver", name: "Silver", min: 500, bonus: 1 },
  { key: "gold", name: "Gold", min: 2000, bonus: 2 },
  { key: "platinum", name: "Platinum", min: 10000, bonus: 3 },
]

/** Bonuses above this are refused: they would eat most of a 10% margin. */
export const MAX_LEVEL_BONUS = 10
const KEY = "levels_config"
const TZ = "Asia/Kolkata"

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24) || "level"

export function normalizeLevels(input: Partial<LevelsConfig> | null | undefined): LevelsConfig {
  const raw = Array.isArray(input?.levels) && input!.levels.length ? input!.levels : DEFAULT_LEVELS
  const seen = new Set<string>()
  const levels = raw
    .map((l) => ({
      name: String(l?.name ?? "").trim().slice(0, 20),
      min: Math.max(0, Math.round(Number(l?.min) || 0)),
      bonus: Math.min(MAX_LEVEL_BONUS, Math.max(0, Math.round((Number(l?.bonus) || 0) * 100) / 100)),
      key: String(l?.key ?? ""),
    }))
    .filter((l) => l.name.length >= 2)
    .sort((a, b) => a.min - b.min)
    .slice(0, 8)
    .map((l, i) => {
      let key = slug(l.key || l.name)
      while (seen.has(key)) key = `${key}-${i}`
      seen.add(key)
      return { key, name: l.name, min: i === 0 ? 0 : l.min, bonus: l.bonus }
    })
  return { enabled: input?.enabled !== false, levels: levels.length >= 2 ? levels : DEFAULT_LEVELS }
}

export async function getLevelsConfig(): Promise<LevelsConfig> {
  try {
    const raw = await readAppSetting(KEY)
    return normalizeLevels(raw ? JSON.parse(raw) : null)
  } catch {
    return normalizeLevels(null)
  }
}

export async function saveLevelsConfig(input: Partial<LevelsConfig>): Promise<LevelsConfig> {
  const c = normalizeLevels(input)
  await writeAppSetting(KEY, JSON.stringify(c))
  bonusCache.clear()
  return c
}

/** The level a monthly amount reaches. */
export function levelForAmount(levels: LevelDef[], amount: number): LevelDef {
  let hit = levels[0]
  for (const l of levels) if (amount >= l.min) hit = l
  return hit
}

type Rows = { rows?: Record<string, unknown>[] }

/** Approved earnings this month and last month, in India time. */
export async function monthlyEarnings(affiliateId: number): Promise<{ thisMonth: number; lastMonth: number }> {
  const r = ((await db.execute(sql`
    with b as (select date_trunc('month', now() at time zone ${TZ}) as m)
    select
      coalesce(sum("payout"::numeric) filter (where ("createdAt" at time zone 'UTC' at time zone ${TZ}) >= b.m), 0) as this_month,
      coalesce(sum("payout"::numeric) filter (where ("createdAt" at time zone 'UTC' at time zone ${TZ}) >= b.m - interval '1 month'
                                                and ("createdAt" at time zone 'UTC' at time zone ${TZ}) < b.m), 0) as last_month
    from "conversion", b
    where "affiliateId" = ${affiliateId} and "status" = 'approved'
      and "createdAt" >= now() - interval '70 days'
      and coalesce("externalOfferId", '') <> 'publisher-postback-test'
  `)) as Rows).rows?.[0]
  return { thisMonth: Number(r?.this_month ?? 0), lastMonth: Number(r?.last_month ?? 0) }
}

export interface LevelStatus {
  enabled: boolean
  levels: LevelDef[]
  current: LevelDef
  /** Why this level: this month's earnings, last month's, or an admin's pin. */
  basis: "this-month" | "last-month" | "pinned"
  thisMonth: number
  lastMonth: number
  next: LevelDef | null
  /** Still to earn this month for the next level. */
  toNext: number
  /** 0–1 progress from the current level to the next, this month. */
  progress: number
  /** When the level comes from last month: what keeps it next month. */
  keepTarget: number | null
  /** Bonus earned this month (approved conversions). */
  bonusThisMonth: number
  pinned: string | null
}

export async function levelStatus(affiliateId: number): Promise<LevelStatus> {
  await ensureOpsSchema()
  const [config, earned, meta, bonus] = await Promise.all([
    getLevelsConfig(),
    monthlyEarnings(affiliateId),
    db.execute(sql`select "level_override" from "publisher_meta" where "affiliate_id" = ${affiliateId}`),
    db.execute(sql`
      select coalesce(sum(b."amount"), 0) as total from "conversion_bonus" b join "conversion" c on c."id" = b."conversion_id"
      where b."affiliate_id" = ${affiliateId} and c."status" = 'approved'
        and (b."created_at" at time zone ${TZ}) >= date_trunc('month', now() at time zone ${TZ})
    `),
  ])
  const levels = config.levels
  const pinned = String(((meta as Rows).rows?.[0]?.level_override as string | null) ?? "") || null
  const byThis = levelForAmount(levels, earned.thisMonth)
  const byLast = levelForAmount(levels, earned.lastMonth)
  const pin = pinned ? levels.find((l) => l.key === pinned) ?? null : null
  const current = pin ?? (byLast.min > byThis.min ? byLast : byThis)
  const basis: LevelStatus["basis"] = pin ? "pinned" : byLast.min > byThis.min ? "last-month" : "this-month"
  const idx = levels.findIndex((l) => l.key === current.key)
  const next = levels[idx + 1] ?? null
  const toNext = next ? Math.max(0, next.min - earned.thisMonth) : 0
  const from = current.min
  const progress = next ? Math.min(1, Math.max(0, (earned.thisMonth - (basis === "this-month" ? from : 0)) / Math.max(1, next.min - (basis === "this-month" ? from : 0)))) : 1
  return {
    enabled: config.enabled,
    levels,
    current,
    basis,
    thisMonth: earned.thisMonth,
    lastMonth: earned.lastMonth,
    next,
    toNext,
    progress,
    keepTarget: basis === "last-month" ? Math.max(0, current.min - earned.thisMonth) : null,
    bonusThisMonth: Number(((bonus as Rows).rows?.[0]?.total as number | string | undefined) ?? 0),
    pinned: pin?.key ?? null,
  }
}

// ------------------------------------------------- bonus at conversion time --

type Bonus = { key: string; name: string; pct: number }
const bonusCache = new Map<number, { at: number; value: Bonus | null }>()

/** The bonus a publisher earns on a new conversion right now (cached a minute). */
export async function levelBonusFor(affiliateId: number | null | undefined): Promise<Bonus | null> {
  if (!affiliateId) return null
  const hit = bonusCache.get(affiliateId)
  if (hit && Date.now() - hit.at < 60_000) return hit.value
  let value: Bonus | null = null
  try {
    const s = await levelStatus(affiliateId)
    value = s.enabled && s.current.bonus > 0 ? { key: s.current.key, name: s.current.name, pct: s.current.bonus } : null
  } catch (error) {
    console.error("[levels] bonus lookup failed:", error)
  }
  bonusCache.set(affiliateId, { at: Date.now(), value })
  return value
}

/**
 * The publisher's payout with their level bonus. The bonus never takes the
 * payout above what the network paid (gross), so OfferZoro never pays out
 * more than it earns.
 */
export function withLevelBonus(net: number, gross: number, bonus: Bonus | null): { net: number; amount: number } {
  if (!bonus || net <= 0) return { net, amount: 0 }
  const want = Math.round(net * (bonus.pct / 100) * 10000) / 10000
  const room = Math.max(0, Math.round((gross - net) * 10000) / 10000)
  const amount = Math.min(want, room)
  return { net: Math.round((net + amount) * 10000) / 10000, amount }
}

/** Forget cached bonuses (after an admin pins a level or edits the program). */
export function clearLevelCache(affiliateId?: number) {
  if (affiliateId) bonusCache.delete(affiliateId)
  else bonusCache.clear()
}
