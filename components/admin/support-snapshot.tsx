import Link from "next/link"
import { ArrowRight, MessagesSquare } from "lucide-react"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { Panel } from "@/components/shared/ui-kit"
import { Button } from "@/components/ui/button"
import type { Team } from "@/lib/ops/teams"

export interface SupportNumbers {
  mine: number
  unassigned: number
  open: number
  resolvedToday: number
  avgFirstResponseMin: number | null
}

/** Chat numbers for the Overview (server only). */
export async function supportSnapshot(userId: string, team: Team): Promise<SupportNumbers> {
  try {
    await ensureOpsSchema()
    const res = await db.execute(sql`
      select
        count(*) filter (where "assigned_to" = ${userId} and "status" = 'open')::int as mine,
        count(*) filter (where "assigned_to" is null and "status" <> 'resolved' and (${team} = 'owner' or "team" = ${team}))::int as unassigned,
        count(*) filter (where "status" <> 'resolved' and (${team} = 'owner' or "team" = ${team}))::int as open,
        count(*) filter (where "resolved_at" >= date_trunc('day', now()))::int as resolved_today,
        avg(extract(epoch from ("first_response_at" - "created_at")) / 60) filter (where "first_response_at" >= now() - interval '7 days' and "created_by" = 'publisher') as avg_first
      from "support_conversation"
    `)
    const r = ((res as { rows?: Record<string, unknown>[] }).rows ?? [])[0] ?? {}
    return {
      mine: Number(r.mine ?? 0),
      unassigned: Number(r.unassigned ?? 0),
      open: Number(r.open ?? 0),
      resolvedToday: Number(r.resolved_today ?? 0),
      avgFirstResponseMin: r.avg_first === null || r.avg_first === undefined ? null : Math.round(Number(r.avg_first)),
    }
  } catch {
    return { mine: 0, unassigned: 0, open: 0, resolvedToday: 0, avgFirstResponseMin: null }
  }
}

export function SupportSnapshot({ data }: { data: SupportNumbers }) {
  const rows = [
    ["Waiting on you", data.mine],
    ["Unassigned in your queue", data.unassigned],
    ["Open chats in your queue", data.open],
    ["Resolved today", data.resolvedToday],
  ] as const
  return (
    <Panel
      icon={MessagesSquare}
      title="Support chats"
      description={data.avgFirstResponseMin === null ? "No first replies in the last 7 days yet." : `First reply takes about ${data.avgFirstResponseMin} min on average (7 days).`}
      action={
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/support">
            Open inbox <ArrowRight />
          </Link>
        </Button>
      }
    >
      <dl className="grid grid-cols-2 gap-3">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white/[0.03] px-4 py-3">
            <dt className="text-[12.5px] text-[#A3A1B5]">{k}</dt>
            <dd className="mt-0.5 text-[24px] font-semibold tabular-nums text-[#ECEBF5]">{v}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
