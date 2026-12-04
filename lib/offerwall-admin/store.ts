// Admin controls for offerwalls: hidden/featured offers, points boosts,
// blocked users and IPs, and the log of reward postbacks sent to publishers.
// Tables are created on first use, like the other self-healing tables.

import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

let ready: Promise<void> | null = null

export function ensureOfferwallAdminTables(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        create table if not exists "offerwall_offer_rule" (
          "id" serial primary key,
          "offerwall_id" integer not null default 0,
          "offer_id" integer not null,
          "action" text not null,
          "created_at" timestamptz not null default now(),
          unique ("offerwall_id", "offer_id")
        )`)
      await db.execute(sql`
        create table if not exists "offerwall_boost" (
          "id" serial primary key,
          "offerwall_id" integer not null default 0,
          "multiplier" numeric(5, 2) not null,
          "label" text,
          "starts_at" timestamptz not null,
          "ends_at" timestamptz not null,
          "created_at" timestamptz not null default now()
        )`)
      await db.execute(sql`
        create table if not exists "offerwall_block" (
          "id" serial primary key,
          "offerwall_id" integer not null default 0,
          "kind" text not null,
          "value" text not null,
          "reason" text,
          "created_at" timestamptz not null default now(),
          unique ("offerwall_id", "kind", "value")
        )`)
      await db.execute(sql`
        create table if not exists "offerwall_postback_log" (
          "id" serial primary key,
          "offerwall_id" integer not null,
          "conversion_id" integer,
          "click_id" text,
          "user_id" text,
          "url" text,
          "status" text not null,
          "response" text,
          "attempts" integer not null default 1,
          "created_at" timestamptz not null default now(),
          "last_attempt_at" timestamptz not null default now()
        )`)
      await db.execute(sql`create index if not exists "offerwall_postback_log_wall_idx" on "offerwall_postback_log" ("offerwall_id", "created_at" desc)`)
    })().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

const rows = (r: { rows: unknown[] }) => r.rows as Record<string, unknown>[]

// ------------------------------------------------------------ offer rules --

export type OfferRule = "hide" | "feature"

/** Hidden and featured offers for a wall (its own rules plus "all walls" rules). */
export async function getOfferRules(wallId: number): Promise<{ hidden: Set<number>; featured: Set<number> }> {
  const hidden = new Set<number>()
  const featured = new Set<number>()
  try {
    await ensureOfferwallAdminTables()
    const res = await db.execute(sql`
      select "offerwall_id", "offer_id", "action" from "offerwall_offer_rule"
      where "offerwall_id" in (0, ${wallId})
      order by "offerwall_id" asc`)
    // Wall rules come after global ones and win.
    const byOffer = new Map<number, string>()
    for (const r of rows(res)) byOffer.set(Number(r.offer_id), String(r.action))
    for (const [offerId, action] of byOffer) {
      if (action === "hide") hidden.add(offerId)
      else if (action === "feature") featured.add(offerId)
    }
  } catch (error) {
    console.error("[offerwall] rules read failed:", error)
  }
  return { hidden, featured }
}

// ------------------------------------------------------------ boosts --

export interface ActiveBoost {
  multiplier: number
  label: string | null
  endsAt: string
}

/** The biggest points boost running for a wall at a moment (default: now). */
export async function getActiveBoost(wallId: number, at: Date = new Date()): Promise<ActiveBoost | null> {
  try {
    await ensureOfferwallAdminTables()
    const res = await db.execute(sql`
      select "multiplier", "label", "ends_at" from "offerwall_boost"
      where "offerwall_id" in (0, ${wallId}) and "starts_at" <= ${at.toISOString()} and "ends_at" > ${at.toISOString()}
      order by "multiplier" desc limit 1`)
    const r = rows(res)[0]
    if (!r) return null
    const m = Number(r.multiplier)
    if (!Number.isFinite(m) || m <= 1) return null
    return { multiplier: m, label: (r.label as string) || null, endsAt: new Date(r.ends_at as string).toISOString() }
  } catch (error) {
    console.error("[offerwall] boost read failed:", error)
    return null
  }
}

// ------------------------------------------------------------ blocks --

/** Is this end user or IP blocked on this wall (or on every wall)? */
export async function findBlock(wallId: number, userId: string | null | undefined, ip: string | null | undefined): Promise<{ kind: string; value: string; reason: string | null } | null> {
  const user = (userId || "").trim()
  const addr = (ip || "").trim()
  if (!user && !addr) return null
  try {
    await ensureOfferwallAdminTables()
    const res = await db.execute(sql`
      select "kind", "value", "reason" from "offerwall_block"
      where "offerwall_id" in (0, ${wallId})
        and (("kind" = 'user' and "value" = ${user}) or ("kind" = 'ip' and "value" = ${addr}))
      limit 1`)
    const r = rows(res)[0]
    return r ? { kind: String(r.kind), value: String(r.value), reason: (r.reason as string) || null } : null
  } catch (error) {
    console.error("[offerwall] block read failed:", error)
    return null
  }
}

// ------------------------------------------------------------ reward postbacks --

export async function logRewardPostback(e: {
  offerwallId: number
  conversionId: number | null
  clickId: string | null
  userId: string | null
  url: string | null
  status: string
  response: string
}): Promise<void> {
  try {
    await ensureOfferwallAdminTables()
    await db.execute(sql`
      insert into "offerwall_postback_log" ("offerwall_id","conversion_id","click_id","user_id","url","status","response")
      values (${e.offerwallId}, ${e.conversionId}, ${e.clickId}, ${e.userId}, ${e.url}, ${e.status}, ${e.response.slice(0, 500)})`)
  } catch (error) {
    console.error("[offerwall] reward postback log failed:", error)
  }
}
