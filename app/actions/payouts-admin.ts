"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { logAudit } from "@/lib/ops/audit"
import { getAdminIdentity, requirePermission, canArea } from "@/lib/ops/access"
import { ensureOpsSchema } from "@/lib/ops/schema"
import {
  detailsLine,
  maskDetails,
  METHOD_INFO,
  nextRunDate,
  normalizeMethod,
  parseDetails,
  scheduleLabel,
  type MethodKey,
  type PayoutSettings,
} from "@/lib/payouts/config"
import {
  computeCandidates,
  executeRun,
  getPayoutSettings,
  markPaid,
  rejectPayout,
  savePayoutSettings,
  setHold,
  summarize,
  type RunCandidate,
} from "@/lib/payouts/store"

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]
const num = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}
const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null)

async function requirePayoutsArea() {
  const me = await getAdminIdentity()
  if (!me || !canArea(me.team, "payouts")) throw new Error("Unauthorized")
  return me
}

export interface QueueRow {
  id: number
  affiliateId: number
  publisher: string
  email: string
  method: MethodKey | null
  methodLabel: string
  destination: string
  details: string
  amount: number
  fee: number
  net: number
  createdAt: string
  note: string | null
  /** Payout details changed after this payout was created: check before paying. */
  detailsChanged: boolean
}

export interface HoldRow {
  affiliateId: number
  name: string
  email: string
  reason: string | null
  balance: number
  since: string | null
}

export interface RunRow {
  id: number
  date: string
  kind: string
  by: string | null
  count: number
  total: number
  createdAt: string
}

export interface PayoutsBoard {
  settings: PayoutSettings
  scheduleLabel: string
  nextRun: string
  canManage: boolean
  queue: QueueRow[]
  holds: HoldRow[]
  runs: RunRow[]
  stats: {
    toPay: { count: number; amount: number; net: number }
    paidThisMonth: { count: number; amount: number }
    owed: number
    estimate: { count: number; total: number; net: number }
  }
}

export async function getPayoutsBoard(): Promise<PayoutsBoard> {
  const me = await requirePayoutsArea()
  await ensureOpsSchema()
  const settings = await getPayoutSettings()
  const [queueRes, holdsRes, runsRes, paidRes, owedRes, candidates] = await Promise.all([
    db.execute(sql`
      select p."id", p."affiliateId", p."amount", p."fee", p."method", p."payoutDetails", p."notes", p."createdAt",
        a."name", a."email", pm."method_changed_at"
      from "payout" p
      join "affiliate" a on a."id" = p."affiliateId"
      left join "publisher_meta" pm on pm."affiliate_id" = p."affiliateId"
      where p."status" in ('pending', 'approved', 'processing')
      order by p."method", p."createdAt"
    `),
    db.execute(sql`
      select pm."affiliate_id", pm."hold_reason", pm."updated_at", a."name", a."email", a."balance"
      from "publisher_meta" pm join "affiliate" a on a."id" = pm."affiliate_id"
      where pm."payout_hold" = true order by pm."updated_at" desc
    `),
    db.execute(sql`select "id", "run_date", "kind", "created_by_name", "count", "total", "created_at" from "payout_run" order by "created_at" desc limit 8`),
    db.execute(sql`
      select count(*)::int as n, coalesce(sum("amount"::numeric), 0) as total from "payout"
      where "status" = 'completed' and coalesce("processedAt", "updatedAt") >= date_trunc('month', now())
    `),
    db.execute(sql`select coalesce(sum(greatest("balance"::numeric, 0)), 0) as owed from "affiliate"`),
    computeCandidates(settings),
  ])

  const queue: QueueRow[] = rows(queueRes).map((r) => {
    const method = normalizeMethod(r.method as string)
    const raw = typeof r.payoutDetails === "string" ? r.payoutDetails : r.payoutDetails ? JSON.stringify(r.payoutDetails) : null
    const details = method ? parseDetails(method, raw) : {}
    const amount = num(r.amount)
    const fee = num(r.fee)
    const changed = r.method_changed_at && new Date(String(r.method_changed_at)).getTime() > new Date(String(r.createdAt)).getTime()
    return {
      id: Number(r.id),
      affiliateId: Number(r.affiliateId),
      publisher: String(r.name || r.email),
      email: String(r.email),
      method,
      methodLabel: method ? METHOD_INFO[method].label : String(r.method),
      destination: method ? maskDetails(method, details) : "—",
      details: method ? detailsLine(method, details) : raw ?? "",
      amount,
      fee,
      net: Math.max(0, amount - fee),
      createdAt: iso(r.createdAt)!,
      note: (r.notes as string | null) ?? null,
      detailsChanged: Boolean(changed),
    }
  })
  const est = summarize(candidates)
  return {
    settings,
    scheduleLabel: scheduleLabel(settings),
    nextRun: nextRunDate(settings),
    canManage: me.team === "owner" || me.team === "finance",
    queue,
    holds: rows(holdsRes).map((r) => ({
      affiliateId: Number(r.affiliate_id),
      name: String(r.name || r.email),
      email: String(r.email),
      reason: (r.hold_reason as string | null) ?? null,
      balance: num(r.balance),
      since: iso(r.updated_at),
    })),
    runs: rows(runsRes).map((r) => ({
      id: Number(r.id),
      date: String(r.run_date).slice(0, 10),
      kind: String(r.kind),
      by: (r.created_by_name as string | null) ?? null,
      count: Number(r.count ?? 0),
      total: num(r.total),
      createdAt: iso(r.created_at)!,
    })),
    stats: {
      toPay: {
        count: queue.length,
        amount: Math.round(queue.reduce((t, q) => t + q.amount, 0) * 100) / 100,
        net: Math.round(queue.reduce((t, q) => t + q.net, 0) * 100) / 100,
      },
      paidThisMonth: { count: Number(rows(paidRes)[0]?.n ?? 0), amount: num(rows(paidRes)[0]?.total) },
      owed: num(rows(owedRes)[0]?.owed),
      estimate: est,
    },
  }
}

export interface HistoryRow {
  id: number
  affiliateId: number
  publisher: string
  method: string
  amount: number
  fee: number
  status: string
  reference: string | null
  reason: string | null
  createdAt: string
  processedAt: string | null
}

export async function getPayoutHistory(query?: string, status?: string): Promise<HistoryRow[]> {
  await requirePayoutsArea()
  await ensureOpsSchema()
  const q = query?.trim() ? `%${query.trim()}%` : null
  const st = status && ["completed", "rejected", "cancelled", "failed"].includes(status) ? status : null
  const res = await db.execute(sql`
    select p."id", p."affiliateId", p."amount", p."fee", p."method", p."status", p."reference", p."transactionId", p."reject_reason",
      p."createdAt", p."processedAt", a."name", a."email"
    from "payout" p join "affiliate" a on a."id" = p."affiliateId"
    where p."status" not in ('pending', 'approved', 'processing')
      and (${st}::text is null or p."status" = ${st})
      and (${q}::text is null or a."name" ilike ${q} or a."email" ilike ${q} or coalesce(p."reference", p."transactionId", '') ilike ${q} or p."id"::text = ${query?.trim() ?? ""})
    order by coalesce(p."processedAt", p."updatedAt") desc limit 300
  `)
  return rows(res).map((r) => {
    const method = normalizeMethod(r.method as string)
    return {
      id: Number(r.id),
      affiliateId: Number(r.affiliateId),
      publisher: String(r.name || r.email),
      method: method ? METHOD_INFO[method].label : String(r.method),
      amount: num(r.amount),
      fee: num(r.fee),
      status: String(r.status),
      reference: (r.reference as string | null) ?? (r.transactionId as string | null) ?? null,
      reason: (r.reject_reason as string | null) ?? null,
      createdAt: iso(r.createdAt)!,
      processedAt: iso(r.processedAt),
    }
  })
}

export async function previewPayoutRun(): Promise<{ eligible: RunCandidate[]; skipped: RunCandidate[]; total: number; net: number }> {
  await requirePayoutsArea()
  const all = await computeCandidates()
  const eligible = all.filter((c) => c.eligible)
  // Below-minimum is normal and can be many rows; show the interesting skips first.
  const skipped = all.filter((c) => !c.eligible).sort((a, b) => Number(a.reason?.startsWith("Below")) - Number(b.reason?.startsWith("Below")) || b.amount - a.amount).slice(0, 100)
  const s = summarize(all)
  return { eligible, skipped, total: s.total, net: s.net }
}

export async function runPayoutsNow(): Promise<{ ok: true; count: number; total: number } | { error: string }> {
  const me = await requirePermission("payouts.manage")
  try {
    const res = await executeRun("manual", me)
    revalidatePath("/dashboard/payouts")
    return { ok: true, count: res.count, total: res.total }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Couldn't run payouts" }
  }
}

export async function markPayoutsPaid(ids: number[], reference: string): Promise<{ ok: true; count: number; total: number } | { error: string }> {
  const me = await requirePermission("payouts.manage")
  if (!Array.isArray(ids) || ids.length === 0) return { error: "Pick at least one payout." }
  const res = await markPaid(ids.slice(0, 500), String(reference || ""), me)
  revalidatePath("/dashboard/payouts")
  return res.count ? { ok: true, ...res } : { error: "Those payouts were already paid or rejected." }
}

export async function rejectPayoutAction(id: number, reason: string): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("payouts.manage")
  const res = await rejectPayout(Number(id), String(reason || ""), me)
  revalidatePath("/dashboard/payouts")
  return res
}

export async function savePayoutSettingsAction(input: PayoutSettings): Promise<{ ok: true; settings: PayoutSettings } | { error: string }> {
  const me = await requirePermission("payouts.manage")
  const before = await getPayoutSettings()
  const settings = await savePayoutSettings(input)
  const changes: string[] = []
  if (scheduleLabel(before) !== scheduleLabel(settings)) changes.push(`schedule ${scheduleLabel(settings).toLowerCase()}`)
  if (before.holdDays !== settings.holdDays) changes.push(`hold ${settings.holdDays} days`)
  if (before.minimum !== settings.minimum) changes.push(`minimum $${settings.minimum}`)
  if (before.autoCreate !== settings.autoCreate) changes.push(settings.autoCreate ? "automatic payouts on" : "automatic payouts off")
  for (const k of Object.keys(settings.methods) as MethodKey[]) {
    const a = before.methods[k]
    const b = settings.methods[k]
    if (a.enabled !== b.enabled) changes.push(`${METHOD_INFO[k].label} ${b.enabled ? "on" : "off"}`)
    if (a.minimum !== b.minimum || a.feeFixed !== b.feeFixed || a.feePercent !== b.feePercent) changes.push(`${METHOD_INFO[k].label} min $${b.minimum}, fee $${b.feeFixed} + ${b.feePercent}%`)
  }
  await logAudit(me, "settings.payouts", changes.length ? `Payout settings: ${changes.join(", ")}` : "Saved payout settings (no change)")
  revalidatePath("/dashboard/payouts")
  revalidatePath("/publisher/payments")
  return { ok: true, settings }
}

export async function setPayoutHoldAction(affiliateId: number, hold: boolean, reason: string): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("publishers.hold")
  const exists = rows(await db.execute(sql`select 1 from "affiliate" where "id" = ${Number(affiliateId)}`)).length
  if (!exists) return { error: "Publisher not found." }
  await setHold(Number(affiliateId), Boolean(hold), String(reason || ""), me)
  revalidatePath("/dashboard/payouts")
  revalidatePath(`/dashboard/affiliates/${affiliateId}`)
  return { ok: true }
}

/** Audit helper for exports (who downloaded payment details). */
export async function noteExport(method: string, count: number): Promise<void> {
  const me = await requirePermission("payouts.manage")
  await logAudit(me, "payout.export", `Exported ${count} ${method} payout${count === 1 ? "" : "s"} to CSV`)
}
