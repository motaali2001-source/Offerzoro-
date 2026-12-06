import { sql } from "drizzle-orm"
import { db } from "@/lib/db"

// Failed password checks, kept in the database so every serverless instance
// sees the same count. Used by /api/auth-verify-password, which Better Auth's
// own rate limiter doesn't cover.

const WINDOW_MINUTES = 15
const MAX_PER_EMAIL = 8
const MAX_PER_IP = 40

let ready: Promise<void> | null = null

function ensureTable(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        create table if not exists "auth_attempt" (
          "id" bigserial primary key,
          "key" text not null,
          "created_at" timestamptz not null default now()
        )
      `)
      await db.execute(sql`create index if not exists "auth_attempt_key_time" on "auth_attempt" ("key", "created_at")`)
    })().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

const emailKey = (email: string) => `pw:${email}`
const ipKey = (ip: string) => `pwip:${ip}`

/** True when this email or IP has failed too often in the last 15 minutes. */
export async function tooManyFailures(email: string, ip: string | null): Promise<boolean> {
  await ensureTable()
  const keys = ip ? [emailKey(email), ipKey(ip)] : [emailKey(email)]
  const result = await db.execute(sql`
    select "key", count(*)::int as n from "auth_attempt"
    where "key" in (${sql.join(keys.map((k) => sql`${k}`), sql`, `)})
      and "created_at" > now() - (${WINDOW_MINUTES} * interval '1 minute')
    group by "key"
  `)
  for (const row of result.rows as { key: string; n: number }[]) {
    if (row.key.startsWith("pw:") && row.n >= MAX_PER_EMAIL) return true
    if (row.key.startsWith("pwip:") && row.n >= MAX_PER_IP) return true
  }
  return false
}

export async function recordFailure(email: string, ip: string | null): Promise<void> {
  await ensureTable()
  await db.execute(sql`insert into "auth_attempt" ("key") values (${emailKey(email)})`)
  if (ip) await db.execute(sql`insert into "auth_attempt" ("key") values (${ipKey(ip)})`)
  // Keep the table small.
  if (Math.random() < 0.05) await db.execute(sql`delete from "auth_attempt" where "created_at" < now() - interval '1 day'`)
}

/** A correct password clears that email's failures. */
export async function clearFailures(email: string): Promise<void> {
  await ensureTable()
  await db.execute(sql`delete from "auth_attempt" where "key" = ${emailKey(email)}`)
}
