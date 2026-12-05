import { formatMoney } from "@/lib/money"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Gift,
  LayoutDashboard,
  MousePointerClick,
  Network,
  RefreshCw,
  Settings,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react"
import { getCommandCenter } from "@/app/actions/admin-console"
import { getNetworkHub } from "@/app/actions/network-hub"
import { OfferIcon } from "@/components/home/offer-icon"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { EmptyState, HeroStat, HeroStats, PageHero, Panel, StatGrid, StatTile } from "@/components/shared/ui-kit"

export const dynamic = "force-dynamic"

const money = (v: number) => formatMoney(v)

function ago(iso: string | null) {
  if (!iso) return "never"
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

const STATUS_TONE: Record<string, string> = {
  approved: "bg-[#E7F8F1] text-[#047857]",
  pending: "bg-[#FEF5E2] text-[#9A5B00]",
  rejected: "bg-[#FDECEC] text-[#C2272D]",
}

export default async function CommandCenterPage() {
  const [data, hub] = await Promise.all([getCommandCenter(), getNetworkHub().catch(() => null)])
  const adbreak = hub?.entries.find((e) => e.key === "adbreak") ?? null
  const { counts, today, week } = data
  const marginPct = week.revenue > 0 ? Math.round((week.margin / week.revenue) * 100) : 0

  const queues: { label: string; detail: string; count: number; href: string; icon: typeof Wallet; cta: string; danger?: boolean }[] = [
    { label: "Publisher approvals", detail: "New publishers waiting for review", count: counts.pendingPublishers, href: "/dashboard/requests", icon: ClipboardList, cta: "Review" },
    { label: "Conversions to review", detail: "Pending conversions to approve or reject", count: counts.pendingConversions, href: "/dashboard/conversions", icon: CheckCircle, cta: "Review" },
    { label: "Payout requests", detail: "Publishers waiting to be paid", count: counts.openPayouts, href: "/dashboard/payouts", icon: Wallet, cta: "Pay" },
    { label: "Network sync errors", detail: "Offer networks that failed to update", count: counts.networkErrors, href: "/dashboard/networks", icon: AlertTriangle, cta: "Fix", danger: true },
  ]
  const waiting = queues.reduce((sum, q) => sum + q.count, 0)
  const open = queues.filter((q) => q.count > 0)

  return (
    <div className="portal-enter space-y-6">
      <PageHero
        eyebrow="Admin"
        icon={LayoutDashboard}
        title="Overview"
        description={
          waiting > 0
            ? `${waiting.toLocaleString("en-US")} ${waiting === 1 ? "item needs" : "items need"} your attention. Here's how the marketplace did in the last 7 days.`
            : "Nothing needs your attention. Here's how the marketplace did in the last 7 days."
        }
        actions={
          <>
            <Button asChild variant="outline" size="icon" aria-label="Settings">
              <Link href="/dashboard/settings">
                <Settings />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/networks">
                <RefreshCw /> Sync AdBreak
              </Link>
            </Button>
            <Button asChild>
              <Link href="/dashboard/affiliates/new">
                <UserPlus /> Add publisher
              </Link>
            </Button>
          </>
        }
      >
        <HeroStats>
          <HeroStat label="Revenue · 7 days" value={money(week.revenue)} />
          <HeroStat label="Paid to publishers · 7 days" value={money(week.payout)} />
          <HeroStat label="Margin · 7 days" value={money(week.margin)} tone="good" hint={`${marginPct}% of revenue`} />
          <HeroStat label="Conversions · 7 days" value={week.conversions.toLocaleString("en-US")} hint="Counted conversions" />
        </HeroStats>
      </PageHero>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel
          title="Needs attention"
          description={open.length > 0 ? `${open.length} of ${queues.length} queues have work waiting` : "Every queue is clear"}
          bodyClassName="px-0 pb-1"
        >
          <ul className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
            {queues.map((q) => {
              const hot = q.count > 0
              return (
                <li key={q.label}>
                  <Link href={q.href} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-[#F9FAFB]">
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        !hot ? "bg-[#E7F8F1] text-[#047857]" : q.danger ? "bg-[#FDECEC] text-[#C2272D]" : "bg-[#F2F0FF] text-[#4C2EE6]",
                      )}
                    >
                      {hot ? <q.icon className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-[#0F1222]">{q.label}</span>
                      <span className="block truncate text-[12.5px] text-[#5F6479]">{hot ? q.detail : "All clear"}</span>
                    </span>
                    <span
                      className={cn(
                        "min-w-8 rounded-full px-2 py-0.5 text-center text-[12.5px] font-semibold tabular-nums",
                        !hot ? "bg-[#F2F3F7] text-[#8A8FA3]" : q.danger ? "bg-[#FDECEC] text-[#C2272D]" : "bg-[#0F1222] text-white",
                      )}
                    >
                      {q.count}
                    </span>
                    <span className={cn("hidden w-14 text-right text-[13px] font-medium sm:block", hot ? "text-[#4C2EE6]" : "text-transparent")}>
                      {q.cta} →
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Panel>

        <Panel
          title="AdBreak Media"
          description="Connected offer network"
          icon={Network}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/networks">
                Open <ArrowRight />
              </Link>
            </Button>
          }
        >
          {!adbreak ? (
            <p className="rounded-lg bg-[#F7F8FA] px-4 py-5 text-[13.5px] text-[#5F6479]">Couldn&apos;t load AdBreak Media right now.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-lg bg-[#F7F8FA] px-3.5 py-3">
                <span
                  className={cn(
                    "h-2.5 w-2.5 shrink-0 rounded-full",
                    adbreak.status === "serving" ? "bg-[#10B981]" : adbreak.paused ? "bg-[#B4B8C5]" : "bg-[#F59E0B]",
                  )}
                />
                <span className="text-[13.5px] font-medium text-[#0F1222]">
                  {adbreak.paused ? "Paused" : adbreak.status === "serving" ? "Serving offers" : adbreak.status === "needs-setup" ? "Needs its API keys" : "Check status"}
                </span>
                <span className="ml-auto text-[12.5px] text-[#5F6479]">{adbreak.paused ? "" : `Updated ${ago(adbreak.lastSyncedAt)}`}</span>
              </div>
              <dl className="grid grid-cols-3 gap-2">
                {[
                  { label: "Live offers", value: adbreak.offersActive.toLocaleString("en-US") },
                  { label: "Conv. · 30d", value: adbreak.conversions30d.toLocaleString("en-US") },
                  { label: "Revenue · 30d", value: formatMoney(adbreak.revenue30d) },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg border border-[#EEF0F4] px-3 py-2.5">
                    <dt className="truncate text-[12px] text-[#5F6479]">{m.label}</dt>
                    <dd className="mt-0.5 truncate text-[16px] font-semibold tabular-nums text-[#0F1222]">{m.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </Panel>
      </div>

      <StatGrid>
        <StatTile icon={DollarSign} tone="violet" label="Revenue today" value={money(today.revenue)} />
        <StatTile icon={TrendingUp} tone="green" label="Margin today" value={money(today.margin)} />
        <StatTile icon={CheckCircle} tone="sky" label="Conversions today" value={today.conversions.toLocaleString("en-US")} />
        <StatTile icon={MousePointerClick} tone="amber" label="Clicks today" value={today.clicks.toLocaleString("en-US")} />
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel
          title="Latest conversions"
          description="Live activity across every publisher"
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/conversions">
                View all <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="px-0 pb-1"
        >
          {data.recent.length === 0 ? (
            <EmptyState icon={Gift} title="No conversions yet" description="As soon as a publisher's user completes an offer, it shows up here." />
          ) : (
            <ul className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
              {data.recent.map((r) => (
                <li key={r.id} className="relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[#F9FAFB]">
                  <Link href={`/dashboard/conversions?open=${r.id}`} className="absolute inset-0" aria-label={`Open conversion ${r.id}`} />
                  <OfferIcon src={r.offerImage} name={r.offerName} className="h-9 w-9 shrink-0 rounded-lg text-[13px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-[#0F1222]">{r.offerName}</p>
                    <p className="truncate text-[12.5px] text-[#5F6479]">
                      {r.affiliateId ? (
                        <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="relative z-10 hover:text-[#4C2EE6] hover:underline">
                          {r.affiliateName || `Publisher ${r.affiliateId}`}
                        </Link>
                      ) : (
                        "Unmatched"
                      )}{" "}
                      · {ago(r.createdAt)}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium capitalize", STATUS_TONE[r.status] || STATUS_TONE.pending)}>{r.status}</span>
                  <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#0F1222]">{money(r.payout)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Top publishers" description="By earnings, last 7 days" bodyClassName="px-0 pb-1">
            {data.topPublishers.length === 0 ? (
              <p className="mx-5 mb-4 rounded-lg bg-[#F7F8FA] px-4 py-5 text-center text-[13.5px] text-[#5F6479]">No publisher earnings this week yet.</p>
            ) : (
              <ol className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
                {data.topPublishers.map((p, i) => (
                  <li key={p.affiliateId}>
                    <Link href={`/dashboard/affiliates/${p.affiliateId}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[#F9FAFB]">
                      <span className="w-5 text-[13px] font-medium tabular-nums text-[#8A8FA3]">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#0F1222]">{p.name || `Publisher ${p.affiliateId}`}</span>
                      <span className="text-[12.5px] text-[#5F6479]">{p.conversions} conv.</span>
                      <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#0F1222]">{money(p.payout)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Top offers" description="By revenue, last 7 days" bodyClassName="px-0 pb-1">
            {data.topOffers.length === 0 ? (
              <p className="mx-5 mb-4 rounded-lg bg-[#F7F8FA] px-4 py-5 text-center text-[13.5px] text-[#5F6479]">No offer revenue this week yet.</p>
            ) : (
              <ol className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
                {data.topOffers.map((o) => (
                  <li key={o.offerId}>
                    <Link href={`/dashboard/offers/${o.offerId}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[#F9FAFB]">
                      <OfferIcon src={o.image} name={o.name} className="h-8 w-8 shrink-0 rounded-lg text-xs" />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#0F1222]">{o.name}</span>
                      <span className="text-[12.5px] text-[#5F6479]">{o.conversions} conv.</span>
                      <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#0F1222]">{money(o.revenue)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
