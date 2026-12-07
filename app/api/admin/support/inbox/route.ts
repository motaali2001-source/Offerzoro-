import { NextRequest, NextResponse } from "next/server"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getAdminIdentity } from "@/lib/ops/access"
import { adminInbox, rebalanceStale, type InboxFilter } from "@/lib/support/store"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const me = await getAdminIdentity()
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const f = (request.nextUrl.searchParams.get("f") || "mine") as InboxFilter
  const q = request.nextUrl.searchParams.get("q") || undefined
  await rebalanceStale().catch(() => 0)
  const filter: InboxFilter = ["mine", "team", "all", "resolved"].includes(f) ? f : "mine"
  const [conversations, counts] = await Promise.all([
    adminInbox(me, filter, q),
    db.execute(sql`
      select
        count(*) filter (where "assigned_to" = ${me.userId} and "status" <> 'resolved')::int as mine,
        count(*) filter (where "assigned_to" = ${me.userId} and "status" <> 'resolved' and "admin_unread" > 0)::int as mine_unread,
        count(*) filter (where "status" <> 'resolved' and (${me.team} = 'owner' or "team" = ${me.team}))::int as team,
        count(*) filter (where "status" <> 'resolved' and "assigned_to" is null and (${me.team} = 'owner' or "team" = ${me.team}))::int as unassigned
      from "support_conversation"
    `),
  ])
  const c = ((counts as { rows?: Record<string, number>[] }).rows ?? [])[0] ?? {}
  return NextResponse.json({ conversations, counts: c, me: { userId: me.userId, team: me.team } }, { headers: { "Cache-Control": "no-store" } })
}
