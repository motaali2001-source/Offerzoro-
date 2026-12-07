import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"

export interface AuditActor {
  userId: string
  name: string
}

/**
 * Records who did what in the admin panel. Never throws: a failed log line
 * must not undo the action it describes.
 */
export async function logAudit(
  actor: AuditActor | null,
  action: string,
  summary: string,
  target?: { type: string; id: string | number },
  meta?: Record<string, unknown>,
): Promise<void> {
  try {
    await ensureOpsSchema()
    await db.execute(sql`
      insert into "audit_log" ("actor_id", "actor_name", "action", "target_type", "target_id", "summary", "meta")
      values (${actor?.userId ?? null}, ${actor?.name ?? "System"}, ${action}, ${target?.type ?? null},
              ${target ? String(target.id) : null}, ${summary.slice(0, 500)}, ${meta ? JSON.stringify(meta) : null}::jsonb)
    `)
  } catch (error) {
    console.error("[audit] could not record", action, error)
  }
}
