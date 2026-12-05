import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureBaseSchema } from "@/lib/db/bootstrap"

/**
 * Messages sent from the public "Get in touch" form, stored so admins can read
 * them in the dashboard even when email isn't configured.
 */
export type ContactRequest = {
  id: number
  name: string
  email: string
  company: string | null
  role: string | null
  website: string | null
  country: string | null
  topic: string
  message: string | null
  createdAt: string
}

let ensured: Promise<void> | null = null

export function ensureContactTable(): Promise<void> {
  if (!ensured) {
    ensured = (async () => {
      await ensureBaseSchema()
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "contact_request" (
          "id" serial PRIMARY KEY,
          "name" text NOT NULL,
          "email" text NOT NULL,
          "company" text,
          "role" text,
          "website" text,
          "country" text,
          "topic" text NOT NULL,
          "message" text,
          "ipAddress" text,
          "createdAt" timestamptz NOT NULL DEFAULT now()
        )
      `)
      await db.execute(sql`CREATE INDEX IF NOT EXISTS "contact_request_created_idx" ON "contact_request" ("createdAt" DESC)`)
    })().catch((error) => {
      ensured = null
      throw error
    })
  }
  return ensured
}

export async function recentRequestsFromIp(ip: string): Promise<number> {
  await ensureContactTable()
  const result = await db.execute(sql`
    SELECT count(*)::int AS n FROM "contact_request"
    WHERE "ipAddress" = ${ip} AND "createdAt" > now() - interval '1 hour'
  `)
  const row = (result as unknown as { rows: { n: number }[] }).rows?.[0]
  return Number(row?.n ?? 0)
}

export async function saveContactRequest(input: Omit<ContactRequest, "id" | "createdAt"> & { ipAddress: string | null }) {
  await ensureContactTable()
  await db.execute(sql`
    INSERT INTO "contact_request" ("name", "email", "company", "role", "website", "country", "topic", "message", "ipAddress")
    VALUES (${input.name}, ${input.email}, ${input.company}, ${input.role}, ${input.website}, ${input.country}, ${input.topic}, ${input.message}, ${input.ipAddress})
  `)
}

export async function listContactRequests(limit = 200): Promise<ContactRequest[]> {
  await ensureContactTable()
  const result = await db.execute(sql`
    SELECT "id", "name", "email", "company", "role", "website", "country", "topic", "message", "createdAt"
    FROM "contact_request"
    ORDER BY "createdAt" DESC
    LIMIT ${limit}
  `)
  const rows = (result as unknown as { rows: Record<string, unknown>[] }).rows ?? []
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name ?? ""),
    email: String(r.email ?? ""),
    company: (r.company as string | null) ?? null,
    role: (r.role as string | null) ?? null,
    website: (r.website as string | null) ?? null,
    country: (r.country as string | null) ?? null,
    topic: String(r.topic ?? ""),
    message: (r.message as string | null) ?? null,
    createdAt: new Date(String(r.createdAt)).toISOString(),
  }))
}

export async function countContactRequestsSince(days: number): Promise<number> {
  await ensureContactTable()
  const result = await db.execute(sql`
    SELECT count(*)::int AS n FROM "contact_request" WHERE "createdAt" > now() - make_interval(days => ${days})
  `)
  return Number((result as unknown as { rows: { n: number }[] }).rows?.[0]?.n ?? 0)
}
