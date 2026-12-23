import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

/**
 * A short record of every email OfferZoro sends: when, to whom, how long the
 * mail server (Hostinger) took to accept it, and its reply, which carries the
 * server's own reference ("queued as ..."). It shows where a slow email lost
 * its time: if the handoff was quick, the wait happened after Hostinger
 * accepted it. Rows older than 14 days are removed. Codes never appear here:
 * only the subject is stored, not the body.
 */

let ready: Promise<void> | null = null

function ensureEmailLog(): Promise<void> {
  if (!ready) {
    ready = db
      .execute(sql`
        create table if not exists "email_log" (
          "id" bigserial primary key,
          "created_at" timestamptz not null default now(),
          "recipient" text not null,
          "subject" text not null,
          "ok" boolean not null,
          "ms" integer not null,
          "reply" text,
          "error" text
        );
        create index if not exists "email_log_created_idx" on "email_log" ("created_at" desc);
      `)
      .then(() => undefined)
      .catch((error) => {
        ready = null
        throw error
      })
  }
  return ready
}

export type EmailLogEntry = {
  recipient: string
  subject: string
  ok: boolean
  ms: number
  reply?: string | null
  error?: string | null
}

const clip = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null)

/** Saves one send. Never throws and never holds up the email by more than 2 s. */
export async function recordEmail(entry: EmailLogEntry): Promise<void> {
  const write = (async () => {
    await ensureEmailLog()
    await db.execute(sql`
      insert into "email_log" ("recipient", "subject", "ok", "ms", "reply", "error")
      values (${clip(entry.recipient, 320) ?? ""}, ${clip(entry.subject, 200) ?? ""}, ${entry.ok}, ${Math.max(0, Math.round(entry.ms))},
        ${clip(entry.reply, 300)}, ${clip(entry.error, 300)})
    `)
    // Keep two weeks: an occasional tidy is enough.
    if (Math.random() < 0.05) {
      await db.execute(sql`delete from "email_log" where "created_at" < now() - interval '14 days'`)
    }
  })().catch((error) => {
    console.error("[email] could not record the send:", error instanceof Error ? error.message : error)
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  await Promise.race([write, new Promise((resolve) => (timer = setTimeout(resolve, 2000)))])
  if (timer) clearTimeout(timer)
}

export type EmailLogRow = {
  id: number
  createdAt: string
  recipient: string
  subject: string
  ok: boolean
  ms: number
  reply: string | null
  error: string | null
}

export type EmailLogSummary = {
  rows: EmailLogRow[]
  /** Emails sent in the last 24 hours. */
  day: number
  /** Of those, how many the mail server refused or that failed to send. */
  failedDay: number
  /** Typical handoff time over the last 50 emails, in milliseconds. */
  medianMs: number | null
  /** The slowest handoff among the last 50 emails, in milliseconds. */
  slowestMs: number | null
}

export async function recentEmails(limit = 25): Promise<EmailLogSummary> {
  await ensureEmailLog()
  const [rows, stats] = await Promise.all([
    db.execute(sql`
      select "id", "created_at", "recipient", "subject", "ok", "ms", "reply", "error"
      from "email_log" order by "created_at" desc limit ${limit}
    `),
    db.execute(sql`
      select
        (select count(*)::int from "email_log" where "created_at" >= now() - interval '1 day') as day,
        (select count(*)::int from "email_log" where "created_at" >= now() - interval '1 day' and not "ok") as failed_day,
        (select percentile_cont(0.5) within group (order by "ms") from (select "ms" from "email_log" where "ok" order by "created_at" desc limit 50) r) as median_ms,
        (select max("ms") from (select "ms" from "email_log" where "ok" order by "created_at" desc limit 50) r) as slowest_ms
    `),
  ])
  const s = (stats.rows[0] ?? {}) as Record<string, unknown>
  const num = (v: unknown) => (v === null || v === undefined ? null : Math.round(Number(v)))
  return {
    rows: (rows.rows as Array<Record<string, unknown>>).map((r) => ({
      id: Number(r.id),
      createdAt: new Date(r.created_at as string).toISOString(),
      recipient: String(r.recipient ?? ""),
      subject: String(r.subject ?? ""),
      ok: Boolean(r.ok),
      ms: Number(r.ms ?? 0),
      reply: (r.reply as string | null) ?? null,
      error: (r.error as string | null) ?? null,
    })),
    day: Number(s.day ?? 0),
    failedDay: Number(s.failed_day ?? 0),
    medianMs: num(s.median_ms),
    slowestMs: num(s.slowest_ms),
  }
}
