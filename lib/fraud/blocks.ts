import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { logAudit, type AuditActor } from "@/lib/ops/audit"

/**
 * Blocked traffic. A block stops new clicks from being recorded (the visitor
 * sees "offer unavailable") and rejects conversions that still come in for
 * earlier clicks.
 *
 *   ip    — a visitor IP, everywhere or for one publisher
 *   sub   — one publisher's sub ID (sub ID 1)
 *   offer — one publisher on one offer
 */

export type BlockKind = "ip" | "sub" | "offer"

export interface TrafficBlock {
  id: number
  kind: BlockKind
  value: string
  affiliateId: number | null
  affiliateName: string | null
  offerId: number | null
  offerName: string | null
  reason: string | null
  by: string | null
  at: string
  hits: number
  lastHitAt: string | null
}

type Row = Record<string, unknown>
const rowsOf = (r: unknown) => ((r as { rows?: Row[] }).rows ?? []) as Row[]
const n = (v: unknown) => Number(v ?? 0) || 0

const IP_RE = /^((\d{1,3}\.){3}\d{1,3}|[0-9a-f:]{3,45})$/i
export const normalizeIp = (ip: string | null | undefined) => (ip ?? "").trim().toLowerCase().replace(/^::ffff:/, "")

export function cleanBlock(raw: unknown): { kind: BlockKind; value: string; affiliateId: number | null; offerId: number | null; reason: string | null } {
  const r = (raw ?? {}) as Record<string, unknown>
  const kind: BlockKind = r.kind === "sub" ? "sub" : r.kind === "offer" ? "offer" : "ip"
  const affiliateId = Number.isInteger(Number(r.affiliateId)) && Number(r.affiliateId) > 0 ? Number(r.affiliateId) : null
  const offerId = Number.isInteger(Number(r.offerId)) && Number(r.offerId) > 0 ? Number(r.offerId) : null
  const reason = String(r.reason ?? "").trim().slice(0, 200) || null
  if (kind === "ip") {
    const value = normalizeIp(String(r.value ?? ""))
    if (!IP_RE.test(value)) throw new Error("Enter a valid IP address")
    return { kind, value, affiliateId, offerId: null, reason }
  }
  if (!affiliateId) throw new Error("Choose the publisher")
  if (kind === "sub") {
    const value = String(r.value ?? "").trim().slice(0, 120)
    if (!value) throw new Error("Enter the sub ID")
    return { kind, value, affiliateId, offerId: null, reason }
  }
  if (!offerId) throw new Error("Choose the offer")
  return { kind, value: String(offerId), affiliateId, offerId, reason }
}

export async function addBlock(raw: unknown, actor: AuditActor): Promise<TrafficBlock> {
  await ensureOpsSchema()
  const b = cleanBlock(raw)
  resetBlockCache()
  const r = rowsOf(
    await db.execute(sql`
      insert into "traffic_block" ("kind", "value", "affiliate_id", "offer_id", "reason", "created_by_name")
      values (${b.kind}, ${b.value}, ${b.affiliateId}, ${b.offerId}, ${b.reason}, ${actor.name})
      on conflict ("kind", "value", coalesce("affiliate_id", 0), coalesce("offer_id", 0)) do update set "reason" = coalesce(excluded."reason", "traffic_block"."reason")
      returning id`),
  )[0]
  const what = b.kind === "ip" ? `IP ${b.value}${b.affiliateId ? ` for publisher #${b.affiliateId}` : " everywhere"}` : b.kind === "sub" ? `sub ID "${b.value}" of publisher #${b.affiliateId}` : `publisher #${b.affiliateId} on offer #${b.offerId}`
  await logAudit(actor, "fraud.block", `Blocked ${what}${b.reason ? `: ${b.reason}` : ""}`, { type: "traffic_block", id: n(r.id) })
  return (await listBlocks()).find((x) => x.id === n(r.id))!
}

export async function removeBlock(id: number, actor: AuditActor) {
  await ensureOpsSchema()
  resetBlockCache()
  const r = rowsOf(await db.execute(sql`delete from "traffic_block" where id = ${id} returning kind, value, affiliate_id`))[0]
  if (r) await logAudit(actor, "fraud.unblock", `Unblocked ${r.kind === "ip" ? "IP" : r.kind === "sub" ? "sub ID" : "offer"} ${String(r.value)}${r.affiliate_id ? ` (publisher #${r.affiliate_id})` : ""}`, { type: "traffic_block", id })
}

export async function listBlocks(): Promise<TrafficBlock[]> {
  await ensureOpsSchema()
  return rowsOf(
    await db.execute(sql`
      select b.*, a.name as affiliate_name, o.name as offer_name
      from "traffic_block" b left join affiliate a on a.id = b.affiliate_id left join offer o on o.id = b.offer_id
      order by b.id desc limit 500`),
  ).map((r) => ({
    id: n(r.id),
    kind: String(r.kind) as BlockKind,
    value: String(r.value),
    affiliateId: r.affiliate_id == null ? null : n(r.affiliate_id),
    affiliateName: (r.affiliate_name as string | null) ?? null,
    offerId: r.offer_id == null ? null : n(r.offer_id),
    offerName: (r.offer_name as string | null) ?? null,
    reason: (r.reason as string | null) ?? null,
    by: (r.created_by_name as string | null) ?? null,
    at: new Date(String(r.created_at)).toISOString(),
    hits: n(r.hits),
    lastHitAt: r.last_hit_at ? new Date(String(r.last_hit_at)).toISOString() : null,
  }))
}

let emptyUntil = 0

/**
 * The block that applies to this traffic, if any (and counts the hit).
 * One small query per click; skipped for 5 seconds after finding no blocks
 * at all, so sites without blocks pay almost nothing.
 */
export async function findBlock(t: { affiliateId: number; offerId: number; ip?: string | null; subId?: string | null }): Promise<{ id: number; kind: BlockKind; reason: string | null } | null> {
  try {
    if (Date.now() < emptyUntil) return null
    await ensureOpsSchema()
    const ip = normalizeIp(t.ip)
    const sub = (t.subId ?? "").trim()
    const r = rowsOf(
      await db.execute(sql`
        with any_block as (select exists (select 1 from "traffic_block") as yes),
        hit as (
          update "traffic_block" set hits = hits + 1, last_hit_at = now()
          where id = (
            select id from "traffic_block"
            where (kind = 'ip' and value = ${ip} and ${ip !== ""} and (affiliate_id is null or affiliate_id = ${t.affiliateId}))
               or (kind = 'sub' and value = ${sub} and ${sub !== ""} and affiliate_id = ${t.affiliateId})
               or (kind = 'offer' and affiliate_id = ${t.affiliateId} and offer_id = ${t.offerId})
            order by id limit 1)
          returning id, kind, reason
        )
        select (select yes from any_block) as any, hit.* from (select 1) one left join hit on true`),
    )[0]
    if (!r?.any) {
      emptyUntil = Date.now() + 5_000
      return null
    }
    return r.id ? { id: n(r.id), kind: String(r.kind) as BlockKind, reason: (r.reason as string | null) ?? null } : null
  } catch (error) {
    // A broken block check must never stop real traffic.
    console.error("[blocks] check failed:", error)
    return null
  }
}

/** After adding or removing a block, check again right away. */
export function resetBlockCache() {
  emptyUntil = 0
}

export function blockLabel(b: { kind: BlockKind }) {
  return b.kind === "ip" ? "Blocked IP" : b.kind === "sub" ? "Blocked sub ID" : "Publisher blocked on this offer"
}
