import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { logAudit, type AuditActor } from "@/lib/ops/audit"
import { setHold } from "@/lib/payouts/store"

/**
 * Auto rules: when a publisher's or an offer's reversal rate over the last
 * N days goes above a limit (with enough conversions to mean something),
 * OfferZoro acts:
 *   publisher → "flag" (listed for review) or "hold" (payouts on hold)
 *   offer     → "flag" or "pause" (offer paused, nobody can promote it)
 * Each publisher/offer is acted on once per rule until an admin clears it.
 */

export type RuleScope = "publisher" | "offer"
export type RuleAction = "flag" | "hold" | "pause"

export interface ReversalRule {
  id: number
  scope: RuleScope
  threshold: number
  minConversions: number
  windowDays: number
  action: RuleAction
  enabled: boolean
  createdBy: string | null
  lastRunAt: string | null
  openHits: number
}

export interface RuleHit {
  id: number
  ruleId: number
  scope: RuleScope
  targetId: number
  targetName: string
  rate: number
  conversions: number
  reversed: number
  action: RuleAction
  status: "open" | "cleared"
  at: string
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? 0))
  return Number.isFinite(x) ? x : 0
}

const SYSTEM: AuditActor = { userId: "system", name: "Reversal rules" }

export function cleanRule(raw: unknown): Omit<ReversalRule, "id" | "createdBy" | "lastRunAt" | "openHits"> {
  const r = (raw ?? {}) as Record<string, unknown>
  const scope: RuleScope = r.scope === "offer" ? "offer" : "publisher"
  const allowed: RuleAction[] = scope === "offer" ? ["flag", "pause"] : ["flag", "hold"]
  const action = allowed.includes(r.action as RuleAction) ? (r.action as RuleAction) : "flag"
  const threshold = Math.min(Math.max(Number(r.threshold) || 0, 1), 100)
  const minConversions = Math.min(Math.max(Math.round(Number(r.minConversions) || 0), 5), 100000)
  const windowDays = Math.min(Math.max(Math.round(Number(r.windowDays) || 0), 1), 180)
  return { scope, threshold, minConversions, windowDays, action, enabled: r.enabled !== false }
}

export async function listRules(): Promise<ReversalRule[]> {
  await ensureOpsSchema()
  return rowsOf(
    await db.execute(sql`
      select r.*, (select count(*)::int from "reversal_rule_hit" h where h.rule_id = r.id and h.status = 'open') as open_hits
      from "reversal_rule" r order by r.id`),
  ).map((r) => ({
    id: n(r.id),
    scope: r.scope === "offer" ? "offer" : "publisher",
    threshold: n(r.threshold),
    minConversions: n(r.min_conversions),
    windowDays: n(r.window_days),
    action: String(r.action) as RuleAction,
    enabled: !!r.enabled,
    createdBy: (r.created_by_name as string | null) ?? null,
    lastRunAt: r.last_run_at ? new Date(String(r.last_run_at)).toISOString() : null,
    openHits: n(r.open_hits),
  }))
}

export async function listHits(limit = 100): Promise<RuleHit[]> {
  await ensureOpsSchema()
  return rowsOf(
    await db.execute(sql`
      select h.*, case when h.scope = 'offer' then coalesce(o.name, 'Offer #' || h.target_id) else coalesce(a.name, 'Publisher #' || h.target_id) end as target_name
      from "reversal_rule_hit" h
      left join offer o on h.scope = 'offer' and o.id = h.target_id
      left join affiliate a on h.scope = 'publisher' and a.id = h.target_id
      order by (h.status = 'open') desc, h.id desc limit ${limit}`),
  ).map((r) => ({
    id: n(r.id),
    ruleId: n(r.rule_id),
    scope: r.scope === "offer" ? "offer" : "publisher",
    targetId: n(r.target_id),
    targetName: String(r.target_name),
    rate: n(r.rate),
    conversions: n(r.conversions),
    reversed: n(r.reversed),
    action: String(r.action) as RuleAction,
    status: r.status === "cleared" ? "cleared" : "open",
    at: new Date(String(r.created_at)).toISOString(),
  }))
}

/** Run every enabled rule (or one). Returns the new hits. */
export async function runRules(onlyRuleId?: number): Promise<{ checked: number; hits: number }> {
  await ensureOpsSchema()
  const rules = (await listRules()).filter((r) => r.enabled && (!onlyRuleId || r.id === onlyRuleId))
  let hits = 0
  for (const rule of rules) {
    const key = rule.scope === "offer" ? sql`c."offerId"` : sql`c."affiliateId"`
    const found = rowsOf(
      await db.execute(sql`
        select ${key} as target, count(*)::int as conversions,
          count(*) filter (where c.status in ('chargeback', 'rejected'))::int as bad
        from conversion c
        where c."createdAt" >= now() - make_interval(days => ${rule.windowDays})
          and c.status in ('approved', 'pending', 'chargeback', 'rejected')
          and coalesce(c."externalOfferId", '') <> 'publisher-postback-test'
        group by 1
        having count(*) >= ${rule.minConversions}
          and count(*) filter (where c.status in ('chargeback', 'rejected')) * 100.0 / count(*) > ${rule.threshold}
          and not exists (select 1 from "reversal_rule_hit" h where h.rule_id = ${rule.id} and h.target_id = ${key} and h.status = 'open')
      `),
    )
    for (const f of found) {
      const target = n(f.target)
      const rate = Math.round((n(f.bad) / Math.max(1, n(f.conversions))) * 10000) / 100
      await db.execute(sql`
        insert into "reversal_rule_hit" ("rule_id", "scope", "target_id", "rate", "conversions", "reversed", "action")
        values (${rule.id}, ${rule.scope}, ${target}, ${rate}, ${n(f.conversions)}, ${n(f.bad)}, ${rule.action})`)
      const why = `${rate}% of ${n(f.conversions)} conversions reversed in ${rule.windowDays} days (rule: over ${rule.threshold}%)`
      if (rule.action === "hold") {
        await setHold(target, true, `High reversals: ${why}`, SYSTEM)
      } else if (rule.action === "pause") {
        await db.execute(sql`update offer set status = 'paused', "updatedAt" = now() where id = ${target} and status = 'active'`)
        await logAudit(SYSTEM, "reversal.rule", `Paused offer #${target}: ${why}`, { type: "offer", id: target })
      } else {
        await logAudit(SYSTEM, "reversal.rule", `Flagged ${rule.scope} #${target}: ${why}`, { type: rule.scope, id: target })
      }
      hits++
    }
    await db.execute(sql`update "reversal_rule" set last_run_at = now() where id = ${rule.id}`)
  }
  return { checked: rules.length, hits }
}

/** Mark a hit as dealt with (the rule may act on that target again later). Doesn't undo the action. */
export async function clearHit(hitId: number, actor: AuditActor) {
  await ensureOpsSchema()
  await db.execute(sql`update "reversal_rule_hit" set status = 'cleared', cleared_at = now(), cleared_by_name = ${actor.name} where id = ${hitId} and status = 'open'`)
  await logAudit(actor, "reversal.rule", `Cleared reversal-rule alert #${hitId}`, { type: "reversal_rule_hit", id: hitId })
}

/** Defaults for a fresh install: flag publishers over 30%, flag offers over 40%. */
export async function ensureDefaultRules() {
  await ensureOpsSchema()
  await db.execute(sql`
    insert into "reversal_rule" ("scope", "threshold", "min_conversions", "window_days", "action", "created_by_name")
    select * from (values ('publisher', 30::numeric, 20, 30, 'flag', 'OfferZoro'), ('offer', 40::numeric, 30, 30, 'flag', 'OfferZoro')) v
    where not exists (select 1 from "reversal_rule")`)
}
