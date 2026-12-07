import { NextResponse } from "next/server"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getAdminIdentity } from "@/lib/ops/access"
import { ensureOpsSchema } from "@/lib/ops/schema"

export const dynamic = "force-dynamic"

/**
 * Heartbeat from the admin panel (about once a minute): marks the admin as
 * online for chat routing and returns the support badge count — chats
 * assigned to them with unread messages, plus unassigned chats for their team.
 */
export async function POST() {
  const me = await getAdminIdentity()
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  await ensureOpsSchema()
  await db.execute(sql`update "admin_member" set "last_seen_at" = now() where "user_id" = ${me.userId}`)
  const res = await db.execute(sql`
    select count(*)::int as n from "support_conversation"
    where "status" <> 'resolved' and (
      ("assigned_to" = ${me.userId} and "admin_unread" > 0)
      or ("assigned_to" is null and (${me.team} = 'owner' or "team" = ${me.team}))
    )
  `)
  const supportWaiting = Number(((res as { rows?: { n?: number }[] }).rows ?? [])[0]?.n ?? 0)
  return NextResponse.json({ supportWaiting })
}
