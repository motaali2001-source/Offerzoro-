import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

// Every inbound postback, matched or not, so an admin can see exactly what a
// network sent and what OfferZoro did with it. Created on first use.

let ready: Promise<void> | null = null

export function ensurePostbackLog(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        create table if not exists "postback_log" (
          "id" serial primary key,
          "created_at" timestamptz not null default now(),
          "source" text not null,
          "query" text,
          "ip" text,
          "outcome" text not null,
          "matched_by" text,
          "message" text,
          "conversion_id" integer,
          "affiliate_id" integer,
          "click_id" text,
          "http_status" integer
        )
      `)
      await db.execute(sql`create index if not exists "postback_log_created_idx" on "postback_log" ("created_at" desc)`)
    })().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

export interface PostbackLogEntry {
  source: string
  query: string | null
  ip: string | null
  outcome: string
  matchedBy: string | null
  message: string | null
  conversionId: number | null
  affiliateId: number | null
  clickId: string | null
  httpStatus: number
}

/** Write one log row. Never throws: logging must not break a postback. */
export async function writePostbackLog(e: PostbackLogEntry): Promise<void> {
  try {
    await ensurePostbackLog()
    await db.execute(sql`
      insert into "postback_log" ("source","query","ip","outcome","matched_by","message","conversion_id","affiliate_id","click_id","http_status")
      values (${e.source}, ${e.query?.slice(0, 2000) ?? null}, ${e.ip}, ${e.outcome}, ${e.matchedBy}, ${e.message?.slice(0, 500) ?? null},
              ${e.conversionId}, ${e.affiliateId}, ${e.clickId}, ${e.httpStatus})
    `)
    // Keep 60 days. Cheap thanks to the index; runs on ~2% of writes.
    if (Math.random() < 0.02) {
      await db.execute(sql`delete from "postback_log" where "created_at" < now() - interval '60 days'`)
    }
  } catch (error) {
    console.error("[postback] log write failed:", error)
  }
}

export interface PostbackLogRow {
  id: number
  createdAt: string
  source: string
  query: string | null
  ip: string | null
  outcome: string
  matchedBy: string | null
  message: string | null
  conversionId: number | null
  affiliateId: number | null
  clickId: string | null
  httpStatus: number | null
}

export async function readPostbackLog(opts: { limit?: number; outcome?: string | null } = {}): Promise<PostbackLogRow[]> {
  await ensurePostbackLog()
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500)
  const res = await db.execute(sql`
    select "id","created_at","source","query","ip","outcome","matched_by","message","conversion_id","affiliate_id","click_id","http_status"
    from "postback_log"
    ${opts.outcome ? sql`where "outcome" = ${opts.outcome}` : sql``}
    order by "created_at" desc
    limit ${limit}
  `)
  return (res.rows as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    createdAt: new Date(r.created_at as string).toISOString(),
    source: String(r.source),
    query: (r.query as string) ?? null,
    ip: (r.ip as string) ?? null,
    outcome: String(r.outcome),
    matchedBy: (r.matched_by as string) ?? null,
    message: (r.message as string) ?? null,
    conversionId: r.conversion_id === null || r.conversion_id === undefined ? null : Number(r.conversion_id),
    affiliateId: r.affiliate_id === null || r.affiliate_id === undefined ? null : Number(r.affiliate_id),
    clickId: (r.click_id as string) ?? null,
    httpStatus: r.http_status === null || r.http_status === undefined ? null : Number(r.http_status),
  }))
}

export async function postbackLogStats(): Promise<{ total24h: number; recorded24h: number; unmatched24h: number; failed24h: number; lastAt: string | null }> {
  await ensurePostbackLog()
  const res = await db.execute(sql`
    select
      count(*) filter (where "created_at" > now() - interval '24 hours')::int as total,
      count(*) filter (where "created_at" > now() - interval '24 hours' and "outcome" in ('recorded','reversed'))::int as recorded,
      count(*) filter (where "created_at" > now() - interval '24 hours' and "outcome" in ('unmatched','affiliate-only'))::int as unmatched,
      count(*) filter (where "created_at" > now() - interval '24 hours' and "outcome" in ('error','auth-failed','invalid'))::int as failed,
      max("created_at") as last_at
    from "postback_log"
  `)
  const r = (res.rows[0] ?? {}) as Record<string, unknown>
  return {
    total24h: Number(r.total ?? 0),
    recorded24h: Number(r.recorded ?? 0),
    unmatched24h: Number(r.unmatched ?? 0),
    failed24h: Number(r.failed ?? 0),
    lastAt: r.last_at ? new Date(r.last_at as string).toISOString() : null,
  }
}
