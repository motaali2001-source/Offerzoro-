"use server"

import { revalidatePath } from "next/cache"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { logAudit } from "@/lib/ops/audit"
import { requirePermission } from "@/lib/ops/access"
import { ensureOpsSchema } from "@/lib/ops/schema"

export async function createAnnouncement(input: { title: string; body: string; tone: string; audience: string; days: number | null }): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("announcements.manage")
  await ensureOpsSchema()
  const title = String(input.title || "").trim().slice(0, 120)
  const body = String(input.body || "").trim().slice(0, 1500)
  if (title.length < 3 || body.length < 3) return { error: "Add a title and a message." }
  const tone = ["info", "success", "warning"].includes(input.tone) ? input.tone : "info"
  const audience = input.audience === "active" ? "active" : "all"
  const days = input.days && input.days > 0 ? Math.min(365, Math.round(input.days)) : null
  await db.execute(sql`
    insert into "announcement" ("title", "body", "tone", "audience", "created_by", "created_by_name", "expires_at")
    values (${title}, ${body}, ${tone}, ${audience}, ${me.userId}, ${me.name}, ${days ? sql`now() + make_interval(days => ${days})` : sql`null`})
  `)
  await logAudit(me, "announcement.create", `Posted an announcement: ${title}`)
  revalidatePath("/dashboard/announcements")
  revalidatePath("/publisher")
  return { ok: true }
}

export async function setAnnouncementActive(id: number, active: boolean): Promise<{ ok: true } | { error: string }> {
  const me = await requirePermission("announcements.manage")
  const res = await db.execute(sql`update "announcement" set "active" = ${active} where "id" = ${Number(id)} returning "title"`)
  const title = ((res as { rows?: { title?: string }[] }).rows ?? [])[0]?.title
  if (!title) return { error: "Announcement not found." }
  await logAudit(me, "announcement.toggle", `${active ? "Republished" : "Took down"} the announcement: ${title}`)
  revalidatePath("/dashboard/announcements")
  revalidatePath("/publisher")
  return { ok: true }
}
