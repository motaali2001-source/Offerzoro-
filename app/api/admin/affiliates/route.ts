import { NextResponse } from "next/server"
import { sql } from "drizzle-orm"
import { adminApiGuard } from "@/lib/admin/guard"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"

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
        coalesce(pm."payout_hold", false) as hold, coalesce(pm."tags", '{}') as tags
      from affiliate a
      left join "publisher_meta" pm on pm."affiliate_id" = a.id
      left join (
        select "affiliateId",
          sum(payout::numeric) filter (where status = 'approved') as earnings,
          count(*) filter (where status = 'approved') as conversions,
          sum(payout::numeric) filter (where status = 'approved' and "createdAt" >= now() - interval '30 days') as earnings30
        from conversion
        where coalesce("externalOfferId", '') <> 'publisher-postback-test'
        group by "affiliateId"
      ) c on c."affiliateId" = a.id
      order by coalesce(c.earnings, 0) desc, a."createdAt" desc
    `)
    const rows = ((result as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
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
    }))

    return NextResponse.json({ affiliates })
  } catch (error) {
    console.error("Failed to fetch affiliates:", error)
    return NextResponse.json({ error: "Failed to fetch affiliates" }, { status: 500 })
  }
}
