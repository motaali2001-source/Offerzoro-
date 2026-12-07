import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"

export interface Announcement {
  id: number
  title: string
  body: string
  tone: "info" | "success" | "warning"
  audience: "all" | "active"
  active: boolean
  createdBy: string | null
  createdAt: string
  expiresAt: string | null
}

const rows = (r: unknown) => ((r as { rows?: Record<string, unknown>[] }).rows ?? []) as Record<string, unknown>[]

function toAnn(r: Record<string, unknown>): Announcement {
  return {
    id: Number(r.id),
    title: String(r.title),
    body: String(r.body),
    tone: (["info", "success", "warning"].includes(String(r.tone)) ? r.tone : "info") as Announcement["tone"],
    audience: r.audience === "active" ? "active" : "all",
    active: Boolean(r.active),
    createdBy: (r.created_by_name as string | null) ?? null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    expiresAt: r.expires_at ? new Date(String(r.expires_at)).toISOString() : null,
  }
}

export async function allAnnouncements(): Promise<Announcement[]> {
  await ensureOpsSchema()
  return rows(await db.execute(sql`select * from "announcement" order by "created_at" desc limit 100`)).map(toAnn)
}

/** What a publisher should see now. */
export async function liveAnnouncements(publisherActive: boolean): Promise<Announcement[]> {
  await ensureOpsSchema()
  return rows(
    await db.execute(sql`
      select * from "announcement"
      where "active" = true and ("expires_at" is null or "expires_at" > now()) and ("audience" = 'all' or ${publisherActive})
      order by "created_at" desc limit 3
    `),
  ).map(toAnn)
}
