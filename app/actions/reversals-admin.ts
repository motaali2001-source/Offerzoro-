"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { can, getAdminIdentity, requireArea, requirePermission } from "@/lib/ops/access"
import { logAudit } from "@/lib/ops/audit"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { cleanFilters, isNarrow, listBatches, previewReversal, runReversal, undoReversal, type BatchRow, type ReversalFilters, type ReversalPreview } from "@/lib/reversals/core"
import { DIMENSIONS, reversalReport, type Dimension, type ReversalReport } from "@/lib/reversals/report"
import { cleanRule, clearHit, ensureDefaultRules, listHits, listRules, runRules, type ReversalRule, type RuleHit } from "@/lib/reversals/rules"
import { addBlock, listBlocks, removeBlock, type TrafficBlock } from "@/lib/fraud/blocks"
import { fraudSignals, type FraudSignals } from "@/lib/fraud/signals"
import { setHold } from "@/lib/payouts/store"

type Result<T = object> = ({ ok: true } & T) | { error: string }
const fail = (e: unknown) => ({ error: e instanceof Error ? e.message : "Something went wrong" })
const refresh = () => {
  revalidatePath("/dashboard/reversals")
  revalidatePath("/dashboard/fraud")
  revalidatePath("/dashboard/conversions")
  revalidatePath("/dashboard")
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]

export interface ReversalPickers {
  publishers: { id: number; name: string }[]
  offers: { id: number; name: string }[]
  networks: string[]
  countries: string[]
}

export interface ReversalsOverview {
  dim: Dimension
  report: ReversalReport
  batches: BatchRow[]
  rules: ReversalRule[]
  hits: RuleHit[]
  pickers: ReversalPickers
  canManage: boolean
  canHold: boolean
  canPause: boolean
}

async function pickers(): Promise<ReversalPickers> {
  const [p, o, net, c] = await Promise.all([
    db.execute(sql`select id, name from affiliate order by name limit 2000`),
    db.execute(sql`select id, name from offer where status in ('active', 'paused') order by name limit 3000`),
    db.execute(sql`select distinct coalesce(nullif(lower("externalSource"), ''), 'direct') as n from offer order by 1`),
    db.execute(sql`select distinct upper(country) as c from conversion where country is not null and country <> '' and "createdAt" >= now() - interval '180 days' order by 1 limit 250`),
  ])
  return {
    publishers: rowsOf(p).map((r) => ({ id: Number(r.id), name: String(r.name ?? `Publisher #${r.id}`) })),
    offers: rowsOf(o).map((r) => ({ id: Number(r.id), name: String(r.name ?? `Offer #${r.id}`) })),
    networks: rowsOf(net).map((r) => String(r.n)),
    countries: rowsOf(c).map((r) => String(r.c)).filter((x) => /^[A-Z]{2}$/.test(x)),
  }
}

export async function getReversalsOverview(input: { dim?: string; from?: string; to?: string }): Promise<ReversalsOverview> {
  const me = await requireArea("fraud")
  await ensureOpsSchema()
  await ensureDefaultRules()
  const dim = (DIMENSIONS as readonly string[]).includes(input.dim ?? "") ? (input.dim as Dimension) : "offer"
  const [report, batches, rules, hits, pick] = await Promise.all([
    reversalReport(dim, { from: input.from, to: input.to }),
    listBatches(30),
    listRules(),
    listHits(50),
    pickers(),
  ])
  return {
    dim,
    report,
    batches,
    rules,
    hits,
    pickers: pick,
    canManage: can(me.team, "fraud.manage"),
    canHold: can(me.team, "publishers.hold"),
    canPause: can(me.team, "offers.manage"),
  }
}

export async function previewBulkReversal(raw: ReversalFilters): Promise<Result<{ preview: ReversalPreview }>> {
  try {
    await requirePermission("fraud.manage")
    const f = cleanFilters(raw)
    if (!isNarrow(f)) return { error: "Pick at least one offer, publisher, network, country, sub ID, IP or a click-to-conversion limit." }
    return { ok: true, preview: await previewReversal(f) }
  } catch (e) {
    return fail(e)
  }
}

export async function runBulkReversal(raw: ReversalFilters, reason: string): Promise<Result<{ batchId: number; count: number; amount: number }>> {
  try {
    const me = await requirePermission("fraud.manage")
    const f = cleanFilters(raw)
    if (!isNarrow(f)) return { error: "Pick at least one offer, publisher, network, country, sub ID, IP or a click-to-conversion limit." }
    const r = await runReversal(f, reason, me)
    refresh()
    return { ok: true, ...r }
  } catch (e) {
    return fail(e)
  }
}

export async function undoReversalBatch(batchId: number): Promise<Result<{ count: number; amount: number }>> {
  try {
    const me = await requirePermission("fraud.manage")
    const r = await undoReversal(Number(batchId), me)
    refresh()
    return { ok: true, ...r }
  } catch (e) {
    return fail(e)
  }
}

export async function saveReversalRule(raw: unknown, id?: number): Promise<Result> {
  try {
    const me = await requirePermission("fraud.manage")
    const r = cleanRule(raw)
    if (id) {
      await db.execute(sql`update "reversal_rule" set scope = ${r.scope}, threshold = ${r.threshold}, min_conversions = ${r.minConversions},
        window_days = ${r.windowDays}, action = ${r.action}, enabled = ${r.enabled} where id = ${id}`)
    } else {
      await db.execute(sql`insert into "reversal_rule" (scope, threshold, min_conversions, window_days, action, enabled, created_by_name)
        values (${r.scope}, ${r.threshold}, ${r.minConversions}, ${r.windowDays}, ${r.action}, ${r.enabled}, ${me.name})`)
    }
    const act = r.action === "hold" ? "hold payouts" : r.action === "pause" ? "pause the offer" : "flag it"
    await logAudit(me, "reversal.rule", `${id ? "Updated" : "Added"} reversal rule: ${r.scope} over ${r.threshold}% of ${r.minConversions}+ conversions in ${r.windowDays} days → ${act}${r.enabled ? "" : " (off)"}`)
    refresh()
    return { ok: true }
  } catch (e) {
    return fail(e)
  }
}

export async function deleteReversalRule(id: number): Promise<Result> {
  try {
    const me = await requirePermission("fraud.manage")
    await db.execute(sql`delete from "reversal_rule" where id = ${id}`)
    await logAudit(me, "reversal.rule", `Deleted reversal rule #${id}`)
    refresh()
    return { ok: true }
  } catch (e) {
    return fail(e)
  }
}

export async function runReversalRulesNow(): Promise<Result<{ checked: number; hits: number }>> {
  try {
    await requirePermission("fraud.manage")
    const r = await runRules()
    refresh()
    return { ok: true, ...r }
  } catch (e) {
    return fail(e)
  }
}

export async function clearReversalAlert(hitId: number): Promise<Result> {
  try {
    const me = await requirePermission("fraud.manage")
    await clearHit(hitId, me)
    refresh()
    return { ok: true }
  } catch (e) {
    return fail(e)
  }
}

/* ---------------------------------------------------------------- fraud */

export interface FraudToolsData {
  signals: FraudSignals
  blocks: TrafficBlock[]
  pickers: ReversalPickers
  canManage: boolean
  canHold: boolean
}

export async function getFraudTools(days = 30, affiliateId?: number): Promise<FraudToolsData> {
  const me = await requireArea("fraud")
  const [signals, blocks, pick] = await Promise.all([fraudSignals({ days, affiliateId }), listBlocks(), pickers()])
  return { signals, blocks, pickers: pick, canManage: can(me.team, "fraud.manage"), canHold: can(me.team, "publishers.hold") }
}

export async function addTrafficBlock(raw: unknown): Promise<Result<{ block: TrafficBlock }>> {
  try {
    const me = await requirePermission("fraud.manage")
    const block = await addBlock(raw, me)
    refresh()
    return { ok: true, block }
  } catch (e) {
    return fail(e)
  }
}

export async function removeTrafficBlock(id: number): Promise<Result> {
  try {
    const me = await requirePermission("fraud.manage")
    await removeBlock(id, me)
    refresh()
    return { ok: true }
  } catch (e) {
    return fail(e)
  }
}

/** Quick action from a report row or alert: put a publisher's payouts on hold. */
export async function holdPublisherPayouts(affiliateId: number, reason: string): Promise<Result> {
  try {
    const me = await requirePermission("publishers.hold")
    await setHold(Number(affiliateId), true, reason || "High reversals", me)
    refresh()
    revalidatePath("/dashboard/payouts")
    return { ok: true }
  } catch (e) {
    return fail(e)
  }
}

/** Quick action from a report row or alert: stop an offer for everyone. */
export async function pauseOfferNow(offerId: number): Promise<Result> {
  try {
    const me = await requirePermission("offers.manage")
    const r = rowsOf(await db.execute(sql`update offer set status = 'paused', "updatedAt" = now() where id = ${Number(offerId)} and status = 'active' returning name`))[0]
    if (!r) return { error: "That offer isn't active" }
    await logAudit(me, "reversal.pause", `Paused offer "${String(r.name)}" because of reversals`, { type: "offer", id: Number(offerId) })
    refresh()
    revalidatePath("/dashboard/offers")
    return { ok: true }
  } catch (e) {
    return fail(e)
  }
}

/** Is the current admin allowed to use bulk tools? (For buttons in other pages.) */
export async function canManageFraud(): Promise<boolean> {
  const me = await getAdminIdentity()
  return !!me && can(me.team, "fraud.manage")
}
