import { NextResponse } from "next/server"
import { sql } from "drizzle-orm"
import { adminApiGuard } from "@/lib/admin/guard"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { getLevelsConfig, levelForAmount } from "@/lib/programs/levels"

export const dynamic = "force-dynamic"

/**
 * Every publisher for the admin. Earnings and conversions are worked out from
 * approved conversions (the same rule as Overview and Reports), not from the
 * running counters on the publisher row, which drift after reversals.
 */
export async function GET() {
  const denied = await adminApiGuard("publishers")
  if (denied) return denied

  try {
    await ensureOpsSchema()
    const result = await db.execute(sql`
      select a.id, a."userId", a."visibleAffId", a.name, a.email, a.company, a.website, a.country, a.status, a."createdAt",
        a.balance, a."pendingBalance", a."approvedBalance", a."payoutMethod", a."payoutDetails",
        coalesce(c.earnings, 0) as earnings, coalesce(c.conversions, 0)::int as conversions,
        coalesce(c.earnings30, 0) as earnings30,
        coalesce(pm."payout_hold", false) as hold, coalesce(pm."tags", '{}') as tags,
        coalesce(c.this_month, 0) as this_month, coalesce(c.last_month, 0) as last_month, pm."level_override",
        coalesce(pm."traffic_sources", '{}') as traffic_sources,
        coalesce(c.conv30, 0)::int as conv30, coalesce(c.reversed30, 0)::int as reversed30, coalesce(c.rejected30, 0)::int as rejected30,
        coalesce(k.clicks30, 0)::int as clicks30, greatest(c.last_conv, k.last_click) as last_active,
        (select count(*)::int from "referral" r where r."referrer_id" = a.id) as referrals,
        (select s."name" from "referral" r join affiliate s on s.id = r."referrer_id" where r."referred_id" = a.id) as referred_by
      from affiliate a
      left join "publisher_meta" pm on pm."affiliate_id" = a.id
      left join (
        select "affiliateId",
          sum(payout::numeric) filter (where status = 'approved') as earnings,
          count(*) filter (where status = 'approved') as conversions,
          count(*) filter (where status = 'approved' and "createdAt" >= now() - interval '30 days') as conv30,
          count(*) filter (where status = 'chargeback' and "createdAt" >= now() - interval '30 days') as reversed30,
          count(*) filter (where status = 'rejected' and "createdAt" >= now() - interval '30 days') as rejected30,
          max("createdAt") as last_conv,
          sum(payout::numeric) filter (where status = 'approved' and "createdAt" >= now() - interval '30 days') as earnings30,
          sum(payout::numeric) filter (where status = 'approved' and ("createdAt" at time zone 'UTC' at time zone 'Asia/Kolkata') >= date_trunc('month', now() at time zone 'Asia/Kolkata')) as this_month,
          sum(payout::numeric) filter (where status = 'approved'
            and ("createdAt" at time zone 'UTC' at time zone 'Asia/Kolkata') >= date_trunc('month', now() at time zone 'Asia/Kolkata') - interval '1 month'
            and ("createdAt" at time zone 'UTC' at time zone 'Asia/Kolkata') < date_trunc('month', now() at time zone 'Asia/Kolkata')) as last_month
        from conversion
        where coalesce("externalOfferId", '') <> 'publisher-postback-test'
        group by "affiliateId"
      ) c on c."affiliateId" = a.id
      left join (
        select aff, sum(n) as clicks30, max(last) as last_click from (
          select "affiliateId" as aff, count(*) filter (where "createdAt" >= now() - interval '30 days') as n, max("createdAt") as last from click group by 1
          union all
          select w."affiliateId" as aff, count(*) filter (where k."createdAt" >= now() - interval '30 days') as n, max(k."createdAt") as last
          from offerwall_click k join offerwall w on w.id = k."offerwallId" group by 1
        ) t group by aff
      ) k on k.aff = a.id
      order by coalesce(c.earnings, 0) desc, a."createdAt" desc
    `)
    const rows = ((result as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
    const { levels } = await getLevelsConfig()
    const levelOf = (r: Record<string, unknown>) => {
      const pin = r.level_override ? levels.find((l) => l.key === r.level_override) : undefined
      const a = levelForAmount(levels, Number(r.this_month ?? 0))
      const b = levelForAmount(levels, Number(r.last_month ?? 0))
      const l = pin ?? (b.min > a.min ? b : a)
      return { key: l.key, name: l.name, index: levels.findIndex((x) => x.key === l.key), pinned: !!pin }
    }
    const money = (v: unknown) => Number.parseFloat(String(v ?? 0) || "0").toFixed(4)

    const affiliates = rows.map((r) => ({
      id: Number(r.id),
      userId: String(r.userId ?? ""),
      visibleAffId: r.visibleAffId ? String(r.visibleAffId) : "",
      name: String(r.name ?? ""),
      email: String(r.email ?? ""),
      company: (r.company as string | null) ?? null,
      website: (r.website as string | null) ?? null,
      country: (r.country as string | null) ?? null,
      status: String(r.status ?? "pending"),
      createdAt: new Date(String(r.createdAt)).toISOString(),
      balance: money(r.balance),
      pendingBalance: money(r.pendingBalance),
      approvedBalance: money(r.approvedBalance),
      // Approved earnings, all time and last 30 days
      totalEarnings: money(r.earnings),
      earnings30: money(r.earnings30),
      totalConversions: Number(r.conversions ?? 0),
      paymentMethod: (r.payoutMethod as string | null) ?? null,
      paymentDetails: (r.payoutDetails as string | null) ?? null,
      hold: Boolean(r.hold),
      tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
      level: levelOf(r),
      referrals: Number(r.referrals ?? 0),
      referredBy: (r.referred_by as string | null) ?? null,
      trafficSources: Array.isArray(r.traffic_sources) ? (r.traffic_sources as string[]) : [],
      clicks30: Number(r.clicks30 ?? 0),
      conversions30: Number(r.conv30 ?? 0),
      reversed30: Number(r.reversed30 ?? 0),
      rejected30: Number(r.rejected30 ?? 0),
      lastActive: r.last_active ? new Date(String(r.last_active)).toISOString() : null,
    }))

    return NextResponse.json({ affiliates })
  } catch (error) {
    console.error("Failed to fetch affiliates:", error)
    return NextResponse.json({ error: "Failed to fetch affiliates" }, { status: 500 })
  }
}
