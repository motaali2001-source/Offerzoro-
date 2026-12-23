import Link from "next/link"
import { History } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { getActivity } from "@/app/actions/activity"
import { ACTIVITY_GROUPS } from "@/lib/ops/teams"
import { requireArea } from "@/lib/ops/access"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const DOT: Record<string, string> = {
  team: "bg-[#8B6CFF]",
  payout: "bg-[#4BE3B0]",
  balance: "bg-[#0EA5E9]",
  publisher: "bg-[#FFC857]",
  conversion: "bg-[#E25AA6]",
  support: "bg-[#0369A1]",
  settings: "bg-[#5F6479]",
  announcement: "bg-[#8B6CFF]",
}

function link(t: string | null, id: string | null): string | null {
  if (!t || !id) return null
  if (t === "publisher") return `/dashboard/affiliates/${id}`
  if (t === "conversion") return `/dashboard/conversions?open=${id}`
  if (t === "offer") return `/dashboard/offers/${id}`
  if (t === "conversation") return `/dashboard/support?c=${id}`
  if (t === "payout") return `/dashboard/payouts?tab=history&q=${id}`
  return null
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ g?: string; q?: string }> }) {
  await requireArea("activity")
  const { g, q } = await searchParams
  const rows = await getActivity(g, q)
  const byDay = new Map<string, typeof rows>()
  for (const r of rows) {
    const d = new Date(r.createdAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    byDay.set(d, [...(byDay.get(d) ?? []), r])
  }
  return (
    <div className="portal-enter space-y-5">
      <PageHeader eyebrow="Admin" icon={History} title="Activity log" description="Everything admins changed: payouts, balances, roles, approvals and settings. Newest first." />
      <div className="flex flex-wrap items-center gap-2">
        {[["", "Everything"], ...Object.entries(ACTIVITY_GROUPS)].map(([key, label]) => (
          <Link
            key={key}
            href={key ? `/dashboard/activity?g=${key}` : "/dashboard/activity"}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
              (g ?? "") === key ? "border-[#8B6CFF] bg-[#8B6CFF]/[0.12] text-[#B9A9FF]" : "border-white/[0.1] bg-[#0C0C12] text-[#CFCDE0] hover:bg-white/[0.03]",
            )}
          >
            {label}
          </Link>
        ))}
        <form className="ml-auto w-full sm:w-64" action="/dashboard/activity">
          {g && <input type="hidden" name="g" value={g} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="Search activity"
            className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0C0C12] px-3 text-[13.5px] outline-none focus:border-[#8B6CFF] focus:ring-[3px] focus:ring-[#8B6CFF]/15"
          />
        </form>
      </div>
      {rows.length === 0 ? (
        <Panel>
          <EmptyState icon={History} title="Nothing here yet" description="Admin actions show up here as they happen." />
        </Panel>
      ) : (
        [...byDay.entries()].map(([dayLabel, list]) => (
          <Panel key={dayLabel} title={dayLabel} bodyClassName="px-0 pb-1">
            <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {list.map((r) => {
                const href = link(r.targetType, r.targetId)
                const group = r.action.split(".")[0]
                const body = (
                  <>
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT[group] ?? "bg-white/[0.2]")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] text-[#ECEBF5]">{r.summary}</span>
                      <span className="block text-[12px] text-[#8A889C]">
                        {r.actor} · {new Date(r.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                      </span>
                    </span>
                  </>
                )
                return (
                  <li key={r.id}>
                    {href ? (
                      <Link href={href} className="flex items-start gap-3 px-5 py-3 hover:bg-white/[0.025]">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex items-start gap-3 px-5 py-3">{body}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          </Panel>
        ))
      )}
    </div>
  )
}
