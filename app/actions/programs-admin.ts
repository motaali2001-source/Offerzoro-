"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { can, requireArea, requirePermission } from "@/lib/ops/access"
import { logAudit } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { clearLevelCache, getLevelsConfig, levelForAmount, levelStatus, saveLevelsConfig, type LevelDef, type LevelStatus, type LevelsConfig } from "@/lib/programs/levels"
import { attachReferral, getReferralConfig, referralOverview, saveReferralConfig, settleReferrals, type ReferralConfig } from "@/lib/programs/referrals"
import { qualityReport, type QualityReport } from "@/lib/programs/quality"

type Rows = { rows?: Record<string, unknown>[] }
const rowsOf = (r: unknown) => (r as Rows).rows ?? []
const TZ = "Asia/Kolkata"
type Result = { ok: true; message?: string } | { error: string }

function refresh() {
  revalidatePath("/dashboard/programs")
  revalidatePath("/publisher/rewards")
  revalidatePath("/publisher/rewards/invite")
}

// ---------------------------------------------------------------- overview --

export interface ProgramsOverview {
  levels: LevelsConfig
  perLevel: { key: string; name: string; bonus: number; publishers: number }[]
  bonusThisMonth: number
  bonusLastMonth: number
  closeToNext: { id: number; name: string; level: string; next: string; thisMonth: number; toNext: number }[]
  pinned: { id: number; name: string; level: string }[]
  referral: ReferralConfig
  referrals: {
    referredId: number
    referredName: string
    referrerId: number
    referrerName: string
    rate: number
    status: string
    createdAt: string
    endsAt: string | null
    earned: number
  }[]
  referralTotals: { total: number; active: number; thisMonth: number; earnedAll: number; earnedThisMonth: number; visits30: number }
  canManage: boolean
}

export async function getProgramsOverview(): Promise<ProgramsOverview> {
  const me = await requireArea("programs")
  await ensureOpsSchema()
  const [levels, referral, pubs, bonus, refs, refTotals, visits] = await Promise.all([
    getLevelsConfig(),
    getReferralConfig(),
    db.execute(sql`
      with b as (select date_trunc('month', now() at time zone ${TZ}) as m)
      select a."id", a."name", pm."level_override",
        coalesce(sum(c."payout"::numeric) filter (where (c."createdAt" at time zone 'UTC' at time zone ${TZ}) >= b.m), 0) as this_month,
        coalesce(sum(c."payout"::numeric) filter (where (c."createdAt" at time zone 'UTC' at time zone ${TZ}) >= b.m - interval '1 month'
                                                 and (c."createdAt" at time zone 'UTC' at time zone ${TZ}) < b.m), 0) as last_month
      from "affiliate" a
      cross join b
      left join "conversion" c on c."affiliateId" = a."id" and c."status" = 'approved' and c."createdAt" >= now() - interval '70 days'
        and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
      left join "publisher_meta" pm on pm."affiliate_id" = a."id"
      where a."status" = 'active'
      group by a."id", a."name", pm."level_override", b.m
    `),
    db.execute(sql`
      select
        coalesce(sum(x."amount") filter (where (x."created_at" at time zone ${TZ}) >= date_trunc('month', now() at time zone ${TZ})), 0) as this_month,
        coalesce(sum(x."amount") filter (where (x."created_at" at time zone ${TZ}) >= date_trunc('month', now() at time zone ${TZ}) - interval '1 month'
                                           and (x."created_at" at time zone ${TZ}) < date_trunc('month', now() at time zone ${TZ})), 0) as last_month
      from "conversion_bonus" x join "conversion" c on c."id" = x."conversion_id" where c."status" = 'approved'
    `),
    db.execute(sql`
      select r."referred_id", d."name" as referred_name, r."referrer_id", s."name" as referrer_name, r."rate", r."status", r."created_at", r."ends_at",
        coalesce((select sum(e."amount") from "referral_earning" e where e."referred_id" = r."referred_id" and e."status" = 'credited'), 0) as earned
      from "referral" r
      join "affiliate" d on d."id" = r."referred_id"
      join "affiliate" s on s."id" = r."referrer_id"
      order by r."created_at" desc limit 300
    `),
    db.execute(sql`
      select coalesce(sum("amount") filter (where "status" = 'credited'), 0) as all_time,
        coalesce(sum("amount") filter (where "status" = 'credited' and ("credited_at" at time zone ${TZ}) >= date_trunc('month', now() at time zone ${TZ})), 0) as month
      from "referral_earning"
    `),
    db.execute(sql`select count(*)::int as n from "referral_visit" where "created_at" >= now() - interval '30 days'`),
  ])

  const perLevel = new Map(levels.levels.map((l) => [l.key, { key: l.key, name: l.name, bonus: l.bonus, publishers: 0 }]))
  const close: ProgramsOverview["closeToNext"] = []
  const pinned: ProgramsOverview["pinned"] = []
  for (const r of rowsOf(pubs)) {
    const thisMonth = Number(r.this_month)
    const lastMonth = Number(r.last_month)
    const pin = r.level_override ? levels.levels.find((l) => l.key === r.level_override) : undefined
    const a = levelForAmount(levels.levels, thisMonth)
    const b = levelForAmount(levels.levels, lastMonth)
    const lvl: LevelDef = pin ?? (b.min > a.min ? b : a)
    perLevel.get(lvl.key)!.publishers++
    if (pin) pinned.push({ id: Number(r.id), name: String(r.name), level: pin.name })
    const idx = levels.levels.findIndex((l) => l.key === lvl.key)
    const next = levels.levels[idx + 1]
    if (next && thisMonth > 0) {
      close.push({ id: Number(r.id), name: String(r.name), level: lvl.name, next: next.name, thisMonth, toNext: Math.max(0, next.min - thisMonth) })
    }
  }
  close.sort((x, y) => x.toNext / Math.max(1, x.thisMonth + x.toNext) - y.toNext / Math.max(1, y.thisMonth + y.toNext))

  const list = rowsOf(refs).map((r) => ({
    referredId: Number(r.referred_id),
    referredName: String(r.referred_name),
    referrerId: Number(r.referrer_id),
    referrerName: String(r.referrer_name),
    rate: Number(r.rate),
    status: String(r.status),
    createdAt: new Date(String(r.created_at)).toISOString(),
    endsAt: r.ends_at ? new Date(String(r.ends_at)).toISOString() : null,
    earned: Number(r.earned),
  }))
  const monthStart = new Date(new Date().toLocaleString("en-US", { timeZone: TZ }))
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const b = rowsOf(bonus)[0] ?? {}
  const t = rowsOf(refTotals)[0] ?? {}
  const canManage = can(me.team, "programs.manage")
  return {
    levels,
    perLevel: [...perLevel.values()],
    bonusThisMonth: Number(b.this_month ?? 0),
    bonusLastMonth: Number(b.last_month ?? 0),
    closeToNext: close.slice(0, 8),
    pinned,
    referral,
    referrals: list,
    referralTotals: {
      total: list.length,
      active: list.filter((r) => r.status === "active").length,
      thisMonth: list.filter((r) => new Date(r.createdAt) >= monthStart).length,
      earnedAll: Number(t.all_time ?? 0),
      earnedThisMonth: Number(t.month ?? 0),
      visits30: Number(rowsOf(visits)[0]?.n ?? 0),
    },
    canManage,
  }
}

// ---------------------------------------------------------------- levels --

export async function saveLevels(input: LevelsConfig): Promise<Result> {
  const me = await requirePermission("programs.manage")
  const before = await getLevelsConfig()
  const names = input.levels.map((l) => String(l.name ?? "").trim())
  if (names.some((n) => n.length < 2)) return { error: "Every level needs a name of at least 2 letters." }
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return { error: "Two levels have the same name." }
  const mins = input.levels.slice(1).map((l) => Number(l.min))
  if (mins.some((m) => !Number.isFinite(m) || m <= 0)) return { error: "Every level after the first needs earnings above $0." }
  const saved = await saveLevelsConfig(input)
  const summary = saved.levels.map((l) => `${l.name} $${l.min}+ (+${l.bonus}%)`).join(", ")
  await logAudit(me, "program.levels", `${saved.enabled ? "Levels on" : "Levels off"}: ${summary}`, undefined, { before, after: saved })
  clearLevelCache()
  refresh()
  return { ok: true }
}

export async function pinLevel(affiliateId: number, key: string | null): Promise<Result> {
  const me = await requirePermission("programs.manage")
  await ensureOpsSchema()
  const levels = await getLevelsConfig()
  const lvl = key ? levels.levels.find((l) => l.key === key) : null
  if (key && !lvl) return { error: "That level doesn't exist." }
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "level_override", "updated_at") values (${affiliateId}, ${lvl?.key ?? null}, now())
    on conflict ("affiliate_id") do update set "level_override" = excluded."level_override", "updated_at" = now()
  `)
  const name = rowsOf(await db.execute(sql`select "name" from "affiliate" where "id" = ${affiliateId}`))[0]?.name
  await logAudit(me, "program.level_pin", lvl ? `Pinned ${name} to ${lvl.name}` : `Unpinned ${name}'s level`, { type: "publisher", id: affiliateId })
  clearLevelCache(affiliateId)
  revalidatePath(`/dashboard/affiliates/${affiliateId}`)
  refresh()
  return { ok: true }
}

// -------------------------------------------------------------- referrals --

export async function saveReferralSettings(input: ReferralConfig): Promise<Result> {
  const me = await requirePermission("programs.manage")
  const before = await getReferralConfig()
  const saved = await saveReferralConfig(input)
  await logAudit(
    me,
    "program.referrals",
    `Referrals ${saved.enabled ? "on" : "off"}: ${saved.rate}% for ${saved.months ? `${saved.months} months` : "as long as both are active"}`,
    undefined,
    { before, after: saved },
  )
  refresh()
  return { ok: true, message: "New referrals use these terms. Existing ones keep the rate they started with." }
}

export async function revokeReferral(referredId: number, reasonInput: string): Promise<Result> {
  const me = await requirePermission("programs.manage")
  const reason = String(reasonInput || "").trim().slice(0, 300)
  if (reason.length < 3) return { error: "Add a short reason." }
  const r = rowsOf(
    await db.execute(sql`
      update "referral" set "status" = 'revoked', "revoked_at" = now(), "revoked_by_name" = ${me.name}, "revoke_reason" = ${reason}
      where "referred_id" = ${referredId} and "status" = 'active' returning "referrer_id"
    `),
  )[0]
  if (!r) return { error: "That referral isn't active." }
  await logAudit(me, "program.referral_revoke", `Stopped a referral (publisher #${referredId} referred by #${r.referrer_id}): ${reason}`, { type: "publisher", id: referredId })
  refresh()
  return { ok: true, message: "Stopped. Earnings already credited stay; nothing new is added." }
}

export async function setReferralBlocked(affiliateId: number, blocked: boolean): Promise<Result> {
  const me = await requirePermission("programs.manage")
  await ensureOpsSchema()
  await db.execute(sql`
    insert into "publisher_meta" ("affiliate_id", "referral_blocked", "updated_at") values (${affiliateId}, ${blocked}, now())
    on conflict ("affiliate_id") do update set "referral_blocked" = excluded."referral_blocked", "updated_at" = now()
  `)
  if (blocked) {
    await db.execute(sql`
      update "referral" set "status" = 'revoked', "revoked_at" = now(), "revoked_by_name" = ${me.name}, "revoke_reason" = 'Referrer blocked from the program'
      where "referrer_id" = ${affiliateId} and "status" = 'active'
    `)
  }
  const name = rowsOf(await db.execute(sql`select "name" from "affiliate" where "id" = ${affiliateId}`))[0]?.name
  await logAudit(me, "program.referral_block", `${blocked ? "Blocked" : "Unblocked"} ${name} ${blocked ? "from" : "in"} the referral program`, { type: "publisher", id: affiliateId })
  revalidatePath(`/dashboard/affiliates/${affiliateId}`)
  refresh()
  return { ok: true }
}

/** Link a publisher to a referrer by hand (by publisher ID), or remove the link. */
export async function setReferrer(referredId: number, code: string | null): Promise<Result> {
  const me = await requirePermission("programs.manage")
  await ensureOpsSchema()
  const existing = rowsOf(await db.execute(sql`select "referrer_id" from "referral" where "referred_id" = ${referredId}`))[0]
  if (!code) {
    if (!existing) return { error: "This publisher has no referrer." }
    const earned = rowsOf(await db.execute(sql`select count(*)::int as n from "referral_earning" where "referred_id" = ${referredId}`))[0]
    if (Number(earned?.n) > 0) {
      return { error: "Earnings were already credited for this referral. Use Stop instead, so the history stays." }
    }
    await db.execute(sql`delete from "referral" where "referred_id" = ${referredId}`)
    await logAudit(me, "program.referral_unlink", `Removed the referrer of publisher #${referredId}`, { type: "publisher", id: referredId })
  } else {
    if (existing) return { error: "This publisher already has a referrer. Remove it first." }
    const user = rowsOf(await db.execute(sql`select "userId" from "affiliate" where "id" = ${referredId}`))[0]
    if (!user) return { error: "Publisher not found." }
    const ok = await attachReferral(referredId, String(user.userId), code.trim(), "admin")
    if (!ok) return { error: "No active publisher with that ID can refer (or it's the same publisher)." }
    await logAudit(me, "program.referral_link", `Set publisher #${referredId}'s referrer to #${code.trim()}`, { type: "publisher", id: referredId })
  }
  revalidatePath(`/dashboard/affiliates/${referredId}`)
  refresh()
  return { ok: true }
}

export async function settleReferralsNow(): Promise<Result> {
  const me = await requirePermission("programs.manage")
  const r = await settleReferrals()
  if (r.credited || r.reversed) {
    await logAudit(me, "program.referral_settle", `Settled referrals: ${r.credited} credited, ${r.reversed} taken back ($${r.amount.toFixed(2)})`)
  }
  refresh()
  return { ok: true, message: r.credited || r.reversed ? `${r.credited} credited, ${r.reversed} taken back: $${r.amount.toFixed(2)} in total.` : "Nothing due right now." }
}

// ---------------------------------------------------------- one publisher --

export interface PublisherPrograms {
  level: LevelStatus
  referredBy: { id: number; name: string; status: string; rate: number; earned: number } | null
  referrals: { count: number; active: number; earnedTotal: number; blocked: boolean }
  quality: QualityReport
  canManage: boolean
}

export async function getPublisherPrograms(affiliateId: number): Promise<PublisherPrograms> {
  const me = await requireArea("publishers")
  await ensureOpsSchema()
  const aff = rowsOf(await db.execute(sql`select "id", "visibleAffId" from "affiliate" where "id" = ${affiliateId}`))[0]
  const [level, by, overview, quality] = await Promise.all([
    levelStatus(affiliateId),
    db.execute(sql`
      select r."referrer_id", a."name", r."status", r."rate",
        coalesce((select sum(e."amount") from "referral_earning" e where e."referred_id" = r."referred_id" and e."status" = 'credited'), 0) as earned
      from "referral" r join "affiliate" a on a."id" = r."referrer_id" where r."referred_id" = ${affiliateId}
    `),
    referralOverview({ id: affiliateId, visibleAffId: (aff?.visibleAffId as string | null) ?? null }),
    qualityReport(affiliateId),
  ])
  const b = rowsOf(by)[0]
  const canManage = can(me.team, "programs.manage")
  return {
    level,
    referredBy: b ? { id: Number(b.referrer_id), name: String(b.name), status: String(b.status), rate: Number(b.rate), earned: Number(b.earned) } : null,
    referrals: { count: overview.signups, active: overview.active, earnedTotal: overview.earnedTotal, blocked: overview.blocked },
    quality,
    canManage,
  }
}
