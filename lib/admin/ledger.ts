import { eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { affiliate } from "@/lib/db/schema"
import { ensureOpsSchema } from "@/lib/ops/schema"

// Balance check: what each publisher's balance SHOULD be, worked out from
// their conversions and payouts, next to what is stored.
//
//   available = approved conversion earnings
//             + reversed conversions whose money hasn't been taken back yet
//             - payout requests (except rejected ones)
//   pending   = earnings of conversions still waiting for approval

export interface BalanceRow {
  affiliateId: number
  name: string
  email: string
  stored: { available: number; pending: number }
  expected: { available: number; pending: number }
  /** stored - expected for the available balance (+ = publisher has more than earned). */
  diff: number
  pendingDiff: number
}

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const r2 = (v: number) => Math.round(v * 100) / 100

function ledgerSql(affiliateId?: number) {
  return sql`
    with conv as (
      select "affiliateId" as id,
        coalesce(sum(payout::numeric) filter (where status = 'approved'), 0) as approved,
        coalesce(sum(payout::numeric) filter (where status = 'pending'), 0) as pending
      from conversion
      where coalesce("externalOfferId", '') <> 'publisher-postback-test'
      group by 1
    ), held as (
      select c."affiliateId" as id, coalesce(sum(c.payout::numeric), 0) as held
      from conversion c
      where c.status = 'chargeback'
        and exists (select 1 from chargeback b where b."conversionId" = c.id and b.status = 'pending')
      group by 1
    ), paid as (
      select "affiliateId" as id, coalesce(sum(amount::numeric), 0) as out
      from payout where status not in ('rejected', 'cancelled', 'failed')
      group by 1
    ), adj as (
      select "affiliate_id" as id, coalesce(sum("amount"::numeric), 0) as amount
      from "balance_adjustment" group by 1
    )
    select a.id, a.name, a.email,
      coalesce(a.balance::numeric, 0) as stored_available,
      coalesce(a."pendingBalance"::numeric, 0) as stored_pending,
      coalesce(conv.approved, 0) + coalesce(held.held, 0) + coalesce(adj.amount, 0) - coalesce(paid.out, 0) as expected_available,
      coalesce(conv.pending, 0) as expected_pending
    from affiliate a
    left join conv on conv.id = a.id
    left join held on held.id = a.id
    left join paid on paid.id = a.id
    left join adj on adj.id = a.id
    ${affiliateId ? sql`where a.id = ${affiliateId}` : sql``}
  `
}

function toRow(r: Record<string, unknown>): BalanceRow {
  const stored = { available: r2(n(r.stored_available)), pending: r2(n(r.stored_pending)) }
  const expected = { available: r2(n(r.expected_available)), pending: r2(n(r.expected_pending)) }
  return {
    affiliateId: Number(r.id),
    name: String(r.name ?? ""),
    email: String(r.email ?? ""),
    stored,
    expected,
    diff: r2(stored.available - expected.available),
    pendingDiff: r2(stored.pending - expected.pending),
  }
}

/** Publishers whose stored balance doesn't match their conversions and payouts. */
export async function balanceMismatches(): Promise<BalanceRow[]> {
  await ensureOpsSchema()
  const res = await db.execute(ledgerSql())
  return ((res as unknown as { rows: Record<string, unknown>[] }).rows ?? [])
    .map(toRow)
    .filter((b) => Math.abs(b.diff) >= 0.01 || Math.abs(b.pendingDiff) >= 0.01)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
}

export async function balanceFor(affiliateId: number): Promise<BalanceRow | null> {
  await ensureOpsSchema()
  const res = await db.execute(ledgerSql(affiliateId))
  const row = (res as unknown as { rows: Record<string, unknown>[] }).rows?.[0]
  return row ? toRow(row) : null
}

/** Sets the stored balances to what the conversions and payouts say. */
export async function fixBalance(affiliateId: number): Promise<BalanceRow | null> {
  await ensureOpsSchema()
  return db.transaction(async (tx) => {
    // Lock the publisher so a payout request can't slip in between.
    await tx.execute(sql`select id from affiliate where id = ${affiliateId} for update`)
    const res = await tx.execute(ledgerSql(affiliateId))
    const raw = (res as unknown as { rows: Record<string, unknown>[] }).rows?.[0]
    if (!raw) return null
    const row = toRow(raw)
    await tx
      .update(affiliate)
      .set({
        balance: row.expected.available.toFixed(4),
        pendingBalance: row.expected.pending.toFixed(4),
        updatedAt: new Date(),
      })
      .where(eq(affiliate.id, affiliateId))
    return { ...row, stored: row.expected, diff: 0, pendingDiff: 0 }
  })
}
