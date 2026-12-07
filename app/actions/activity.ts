"use server"

import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { requirePermission } from "@/lib/ops/access"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { ACTIVITY_GROUPS } from "@/lib/ops/teams"

export interface ActivityRow {
  id: number
  actor: string
  action: string
  summary: string
  targetType: string | null
  targetId: string | null
  createdAt: string
}


export async function getActivity(group?: string, q?: string, limit = 150): Promise<ActivityRow[]> {
  await requirePermission("team.manage")
  await ensureOpsSchema()
  const prefix = group && group in ACTIVITY_GROUPS ? `${group}.%` : "%"
  const search = q?.trim() ? `%${q.trim()}%` : "%"
  const res = await db.execute(sql`
    select "id", "actor_name", "action", "summary", "target_type", "target_id", "created_at"
    from "audit_log"
    where "action" like ${prefix} and ("summary" ilike ${search} or coalesce("actor_name", '') ilike ${search})
    order by "created_at" desc limit ${Math.min(500, Math.max(1, limit))}
  `)
  return ((res as { rows?: Record<string, unknown>[] }).rows ?? []).map((r) => ({
    id: Number(r.id),
    actor: String(r.actor_name ?? "System"),
    action: String(r.action),
    summary: String(r.summary),
    targetType: (r.target_type as string | null) ?? null,
    targetId: (r.target_id as string | null) ?? null,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }))
}
