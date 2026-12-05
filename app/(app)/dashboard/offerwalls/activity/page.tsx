import Link from "next/link"
import { Activity, ArrowLeft, Coins, LayoutGrid, MousePointerClick, Search, Target } from "lucide-react"
import { getOfferwallActivity } from "@/app/actions/admin-console"
import { PageHeader } from "@/components/layout/page-header"
import { OfferwallNav } from "@/components/offerwall-admin/offerwall-nav"
import { EmptyState, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { OfferIcon } from "@/components/home/offer-icon"
import { LocalTime } from "@/components/shared/local-time"
import { cn } from "@/lib/utils"

const STATUSES = [
  { value: "", label: "All" },
  { value: "clicked", label: "Clicked" },
  { value: "converted", label: "Converted" },
]

export default async function OfferwallActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>
}) {
  const { q = "", status = "" } = await searchParams
  const { rows, summary } = await getOfferwallActivity({ search: q, status, limit: 150 })
  const rate30 = summary.clicks30 ? (summary.conv30 / summary.clicks30) * 100 : 0
  const href = (next: { q?: string; status?: string }) => {
    const p = new URLSearchParams()
    const nq = next.q ?? q
    const ns = next.status ?? status
    if (nq) p.set("q", nq)
    if (ns) p.set("status", ns)
    const qs = p.toString()
    return `/dashboard/offerwalls/activity${qs ? `?${qs}` : ""}`
  }

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Offerwalls", href: "/dashboard/offerwalls" }, { label: "Activity" }]}
        title="Offerwall activity"
        description="Every click and conversion across publisher offerwalls, newest first."
        actions={
          <Button asChild variant="glass">
            <Link href="/dashboard/offerwalls">
              <ArrowLeft /> All offerwalls
            </Link>
          </Button>
        }
      />
      <OfferwallNav active="activity" />

      <StatGrid>
        <StatTile icon={MousePointerClick} tone="sky" label="Clicks today" value={summary.clicksToday.toLocaleString("en-US")} hint={`${summary.clicks30.toLocaleString("en-US")} in 30 days`} />
        <StatTile icon={Target} tone="green" label="Conversions today" value={summary.convToday.toLocaleString("en-US")} hint={`${rate30.toFixed(1)}% of clicks convert (30 days)`} />
        <StatTile icon={Coins} tone="amber" label="Rewards paid out" value={summary.points30.toLocaleString("en-US")} hint="Points to users, 30 days" />
        <StatTile icon={LayoutGrid} label="Live offerwalls" value={summary.liveWalls} hint={`${summary.walls} created in total`} />
      </StatGrid>

      <section className="overflow-hidden rounded-[24px] bg-white ring-1 ring-[#1C1442]/[0.06] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]">
        <div className="flex flex-col gap-3 border-b border-[#1C1442]/[0.06] p-3 sm:p-4 lg:flex-row lg:items-center">
          <div className="flex gap-1.5">
            {STATUSES.map((s) => (
              <Link
                key={s.value || "all"}
                href={href({ status: s.value })}
                className={cn(
                  "inline-flex h-10 items-center rounded-full px-4 text-[13.5px] font-semibold transition-colors",
                  status === s.value ? "bg-[#1C1442] text-white" : "bg-[#1C1442]/[0.05] text-[#1C1442]/65 hover:bg-[#1C1442]/[0.09]",
                )}
              >
                {s.label}
              </Link>
            ))}
          </div>
          <form action="/dashboard/offerwalls/activity" className="flex flex-1 gap-2">
            {status && <input type="hidden" name="status" value={status} />}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1C1442]/40" />
              <Input name="q" defaultValue={q} placeholder="Click ID, user ID, offer, wall or publisher" className="pl-10" aria-label="Search activity" />
            </div>
            <Button type="submit" className="h-11">
              Search
            </Button>
          </form>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={Activity}
            title={q || status ? "Nothing matches" : "No offerwall activity yet"}
            description={q || status ? "Try a different search or status." : "As soon as users click offers on any publisher's wall, it shows up here."}
          />
        ) : (
          <ul className="divide-y divide-[#1C1442]/[0.05]">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <OfferIcon src={r.offerImage} name={r.offerName || "Offer"} className="h-10 w-10 shrink-0 rounded-xl text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold">{r.offerName || "Unknown offer"}</p>
                  <p className="truncate text-[12.5px] text-[#6B6589]">
                    {r.wallName || "Offerwall"}
                    {r.publisherName ? (
                      <>
                        {" · "}
                        {r.affiliateId ? (
                          <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="hover:underline">
                            {r.publisherName}
                          </Link>
                        ) : (
                          r.publisherName
                        )}
                      </>
                    ) : null}
                    {" · user "}
                    <span className="font-mono">{r.externalUserId}</span>
                    {r.country ? ` · ${r.country}` : ""}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right text-[12.5px] text-[#6B6589] sm:block">
                  <LocalTime value={r.convertedAt || r.createdAt} mode="short" />
                  <p className="font-mono text-[11.5px] text-[#1C1442]/35">{r.clickId.slice(0, 14)}</p>
                </div>
                <div className="flex w-[92px] shrink-0 flex-col items-end gap-1">
                  <Badge variant={r.status === "converted" ? "success" : "secondary"} className="capitalize">
                    {r.status}
                  </Badge>
                  {r.points > 0 && <span className="text-[12.5px] font-semibold tabular-nums text-[#5537EE]">+{r.points.toLocaleString("en-US")} pts</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
