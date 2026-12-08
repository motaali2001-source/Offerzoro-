import { createHash } from "crypto"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { readAppSetting, writeAppSetting } from "@/lib/app-settings"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { getPayoutSettings } from "@/lib/payouts/store"

/**
 * Referral program. A publisher shares offerzoro.com/r/{their publisher ID};
 * whoever signs up through it within 30 days is their referral. The
 * referrer then earns `rate`% of the referred publisher's approved earnings
 * for `months` months, paid by OfferZoro (the referred publisher loses
 * nothing). A conversion's share is credited once it is past the payout
 * hold period, and taken back if that conversion is later reversed.
 * Credits go to the balance as balance adjustments, so payouts and the
 * ledger include them.
 */

export interface ReferralConfig {
  enabled: boolean
  /** % of the referred publisher's approved earnings. */
  rate: number
  /** How long a referral earns, in months (0 = for as long as both are active). */
  months: number
}

export const DEFAULT_REFERRAL: ReferralConfig = { enabled: true, rate: 5, months: 12 }
export const MAX_REFERRAL_RATE = 20
export const REF_COOKIE = "oz_ref"
const KEY = "referral_config"

type Rows = { rows?: Record<string, unknown>[] }
const rowsOf = (r: unknown) => (r as Rows).rows ?? []

export function normalizeReferral(input: Partial<ReferralConfig> | null | undefined): ReferralConfig {
  const rate = Number(input?.rate)
  const months = Number(input?.months)
  return {
    enabled: input?.enabled !== false,
    rate: Number.isFinite(rate) ? Math.min(MAX_REFERRAL_RATE, Math.max(0, Math.round(rate * 100) / 100)) : DEFAULT_REFERRAL.rate,
    months: Number.isFinite(months) ? Math.min(60, Math.max(0, Math.round(months))) : DEFAULT_REFERRAL.months,
  }
}

export async function getReferralConfig(): Promise<ReferralConfig> {
  try {
    const raw = await readAppSetting(KEY)
    return normalizeReferral(raw ? JSON.parse(raw) : null)
  } catch {
    return DEFAULT_REFERRAL
  }
}

export async function saveReferralConfig(input: Partial<ReferralConfig>): Promise<ReferralConfig> {
  const c = normalizeReferral(input)
  await writeAppSetting(KEY, JSON.stringify(c))
  return c
}

/** The code in a publisher's link: their publisher ID. */
export const referralCode = (a: { id: number; visibleAffId?: string | null }) => String(a.visibleAffId || a.id)

/** The publisher a code belongs to, if they can refer. */
export async function findReferrer(code: string): Promise<{ id: number; userId: string; name: string } | null> {
  const c = String(code || "").trim().slice(0, 40)
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(c)) return null
  await ensureOpsSchema()
  const r = rowsOf(
    await db.execute(sql`
      select a."id", a."userId", a."name" from "affiliate" a
      left join "publisher_meta" pm on pm."affiliate_id" = a."id"
      where (a."visibleAffId" = ${c} or a."id"::text = ${c}) and a."status" = 'active' and coalesce(pm."referral_blocked", false) = false
      limit 1
    `),
  )[0]
  return r ? { id: Number(r.id), userId: String(r.userId), name: String(r.name) } : null
}

/** Count a visit to a referral link (once per visitor per day). */
export async function recordReferralVisit(referrerId: number, ip: string | null, ua: string | null) {
  const day = new Date().toISOString().slice(0, 10)
  const visitor = createHash("sha256").update(`${ip ?? "?"}|${ua ?? "?"}|${day}`).digest("hex").slice(0, 32)
  await db
    .execute(sql`insert into "referral_visit" ("referrer_id", "visitor") values (${referrerId}, ${visitor}) on conflict do nothing`)
    .catch(() => undefined)
}

/**
 * Link a brand-new publisher to the publisher who referred them. Never
 * yourself, never twice, never when the program is off.
 */
export async function attachReferral(newAffiliateId: number, newUserId: string, code: string | null | undefined, source: "link" | "admin" = "link"): Promise<boolean> {
  if (!code) return false
  const config = await getReferralConfig()
  if (!config.enabled && source === "link") return false
  const referrer = await findReferrer(code)
  if (!referrer || referrer.id === newAffiliateId || referrer.userId === newUserId) return false
  await db.execute(sql`
    insert into "referral" ("referred_id", "referrer_id", "rate", "source", "ends_at")
    values (${newAffiliateId}, ${referrer.id}, ${config.rate}, ${source},
            ${config.months > 0 ? sql`now() + make_interval(months => ${config.months})` : sql`null`})
    on conflict ("referred_id") do nothing
  `)
  return true
}

// ---------------------------------------------------------------- settle --

/**
 * Credit shares of referred publishers' conversions that are approved and
 * past the hold period, and take back shares of conversions reversed since.
 * Safe to run any time and from several places at once.
 */
export async function settleReferrals(onlyReferrerId?: number): Promise<{ credited: number; reversed: number; amount: number }> {
  await ensureOpsSchema()
  const { holdDays } = await getPayoutSettings()
  const only = onlyReferrerId ? sql`and r."referrer_id" = ${onlyReferrerId}` : sql``
  return db.transaction(async (tx) => {
    // One settlement at a time.
    await tx.execute(sql`select pg_advisory_xact_lock(724031)`)
    const credited = rowsOf(
      await tx.execute(sql`
        insert into "referral_earning" ("conversion_id", "referrer_id", "referred_id", "amount")
        select c."id", r."referrer_id", r."referred_id", round(c."payout"::numeric * r."rate" / 100, 4)
        from "referral" r
        join "conversion" c on c."affiliateId" = r."referred_id"
        join "affiliate" ra on ra."id" = r."referrer_id"
        where r."status" = 'active' ${only}
          and ra."status" = 'active'
          and c."status" = 'approved'
          and c."payout"::numeric > 0
          and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
          and c."createdAt" >= (r."created_at" at time zone 'UTC')
          and (r."ends_at" is null or c."createdAt" < (r."ends_at" at time zone 'UTC'))
          and c."createdAt" <= (now() at time zone 'UTC') - make_interval(days => ${holdDays})
          and not exists (select 1 from "referral_earning" e where e."conversion_id" = c."id")
          and round(c."payout"::numeric * r."rate" / 100, 4) > 0
        returning "referrer_id", "amount"
      `),
    )
    const reversed = rowsOf(
      await tx.execute(sql`
        update "referral_earning" e set "status" = 'reversed', "reversed_at" = now()
        from "conversion" c, "referral" r
        where c."id" = e."conversion_id" and r."referred_id" = e."referred_id"
          and e."status" = 'credited' and c."status" in ('rejected', 'chargeback') ${only}
        returning e."referrer_id", e."amount"
      `),
    )
    // One balance adjustment per referrer for this run.
    const net = new Map<number, { plus: number; minus: number; n: number; m: number }>()
    for (const r of credited) {
      const x = net.get(Number(r.referrer_id)) ?? { plus: 0, minus: 0, n: 0, m: 0 }
      x.plus += Number(r.amount)
      x.n++
      net.set(Number(r.referrer_id), x)
    }
    for (const r of reversed) {
      const x = net.get(Number(r.referrer_id)) ?? { plus: 0, minus: 0, n: 0, m: 0 }
      x.minus += Number(r.amount)
      x.m++
      net.set(Number(r.referrer_id), x)
    }
    let total = 0
    for (const [referrerId, x] of net) {
      const amount = Math.round((x.plus - x.minus) * 10000) / 10000
      if (amount === 0) continue
      total += amount
      const reason =
        x.n && x.m
          ? `Referral earnings: ${x.n} conversion${x.n === 1 ? "" : "s"} added, ${x.m} reversed`
          : x.n
            ? `Referral earnings from ${x.n} conversion${x.n === 1 ? "" : "s"}`
            : `Referral earnings taken back: ${x.m} conversion${x.m === 1 ? "" : "s"} reversed`
      await tx.execute(sql`
        insert into "balance_adjustment" ("affiliate_id", "amount", "reason", "created_by", "created_by_name")
        values (${referrerId}, ${amount}, ${reason}, 'system', 'Referral program')
      `)
      await tx.execute(sql`update "affiliate" set "balance" = "balance" + ${amount}, "updatedAt" = now() where "id" = ${referrerId}`)
    }
    return { credited: credited.length, reversed: reversed.length, amount: Math.round(total * 10000) / 10000 }
  })
}

// ------------------------------------------------------------- overview --

export interface ReferredPublisher {
  id: number
  name: string
  joinedAt: string
  status: string
  referralStatus: string
  endsAt: string | null
  earnedForYou: number
  pendingForYou: number
}

export interface ReferralOverview {
  config: ReferralConfig
  code: string
  visits30: number
  signups: number
  active: number
  earnedTotal: number
  earnedThisMonth: number
  /** Shares of approved conversions still inside the hold period. */
  pending: number
  blocked: boolean
  referred: ReferredPublisher[]
}

export async function referralOverview(affiliate: { id: number; visibleAffId?: string | null }): Promise<ReferralOverview> {
  await ensureOpsSchema()
  const [config, payout] = await Promise.all([getReferralConfig(), getPayoutSettings()])
  const id = affiliate.id
  const [visits, list, totals, meta] = await Promise.all([
    db.execute(sql`select count(*)::int as n from "referral_visit" where "referrer_id" = ${id} and "created_at" >= now() - interval '30 days'`),
    db.execute(sql`
      select r."referred_id", a."name", r."created_at", a."status", r."status" as ref_status, r."ends_at", r."rate",
        coalesce((select sum(e."amount") from "referral_earning" e where e."referred_id" = r."referred_id" and e."status" = 'credited'), 0) as earned,
        coalesce((select sum(round(c."payout"::numeric * r."rate" / 100, 4)) from "conversion" c
          where c."affiliateId" = r."referred_id" and c."status" = 'approved' and r."status" = 'active'
            and c."createdAt" >= (r."created_at" at time zone 'UTC')
            and (r."ends_at" is null or c."createdAt" < (r."ends_at" at time zone 'UTC'))
            and c."createdAt" > (now() at time zone 'UTC') - make_interval(days => ${payout.holdDays})
            and not exists (select 1 from "referral_earning" e where e."conversion_id" = c."id")), 0) as pending
      from "referral" r join "affiliate" a on a."id" = r."referred_id"
      where r."referrer_id" = ${id} order by r."created_at" desc limit 200
    `),
    db.execute(sql`
      select coalesce(sum("amount") filter (where "status" = 'credited'), 0) as total,
        coalesce(sum("amount") filter (where "status" = 'credited' and ("credited_at" at time zone 'Asia/Kolkata') >= date_trunc('month', now() at time zone 'Asia/Kolkata')), 0) as month
      from "referral_earning" where "referrer_id" = ${id}
    `),
    db.execute(sql`select coalesce("referral_blocked", false) as blocked from "publisher_meta" where "affiliate_id" = ${id}`),
  ])
  const referred = rowsOf(list).map((r) => ({
    id: Number(r.referred_id),
    name: String(r.name || "Publisher"),
    joinedAt: new Date(String(r.created_at)).toISOString(),
    status: String(r.status),
    referralStatus: String(r.ref_status),
    endsAt: r.ends_at ? new Date(String(r.ends_at)).toISOString() : null,
    earnedForYou: Number(r.earned),
    pendingForYou: Number(r.pending),
  }))
  const t = rowsOf(totals)[0] ?? {}
  return {
    config,
    code: referralCode(affiliate),
    visits30: Number(rowsOf(visits)[0]?.n ?? 0),
    signups: referred.length,
    active: referred.filter((r) => r.referralStatus === "active" && r.status === "active").length,
    earnedTotal: Number(t.total ?? 0),
    earnedThisMonth: Number(t.month ?? 0),
    pending: referred.reduce((s, r) => s + r.pendingForYou, 0),
    blocked: Boolean(rowsOf(meta)[0]?.blocked),
    referred,
  }
}

/** The few numbers the publisher Home card needs. */
export async function referralSnapshot(affiliateId: number): Promise<{ config: ReferralConfig; signups: number; earnedThisMonth: number; earnedTotal: number; blocked: boolean }> {
  await ensureOpsSchema()
  const [config, r] = await Promise.all([
    getReferralConfig(),
    db.execute(sql`
      select
        (select count(*)::int from "referral" where "referrer_id" = ${affiliateId}) as signups,
        (select coalesce(sum("amount"), 0) from "referral_earning" where "referrer_id" = ${affiliateId} and "status" = 'credited') as total,
        (select coalesce(sum("amount"), 0) from "referral_earning" where "referrer_id" = ${affiliateId} and "status" = 'credited'
           and ("credited_at" at time zone 'Asia/Kolkata') >= date_trunc('month', now() at time zone 'Asia/Kolkata')) as month,
        (select coalesce("referral_blocked", false) from "publisher_meta" where "affiliate_id" = ${affiliateId}) as blocked
    `),
  ])
  const x = rowsOf(r)[0] ?? {}
  return { config, signups: Number(x.signups ?? 0), earnedThisMonth: Number(x.month ?? 0), earnedTotal: Number(x.total ?? 0), blocked: Boolean(x.blocked) }
}
