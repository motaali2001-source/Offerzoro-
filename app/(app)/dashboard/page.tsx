import { formatMoney } from "@/lib/money"
import Link from "next/link"
import {
  AlertTriangle,
  DollarSign,
  LayoutDashboard,
  MousePointerClick,
  TrendingUp,
  ArrowUpRight,
  CheckCircle,
  ClipboardList,
  Gift,
  Network,
  Plus,
  RefreshCw,
  Settings,
  UserPlus,
  Wallet,
} from "lucide-react"
import { getCommandCenter } from "@/app/actions/admin-console"
import { getNetworkHub } from "@/app/actions/network-hub"
import { OfferIcon } from "@/components/home/offer-icon"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { HeroStat, HeroStats, PageHero, StatGrid, StatTile } from "@/components/shared/ui-kit"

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
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  rejected: "bg-rose-50 text-rose-700 ring-rose-200",
}

export default async function CommandCenterPage() {
  const [data, hub] = await Promise.all([getCommandCenter(), getNetworkHub().catch(() => null)])
  const adbreak = hub?.entries.find((e) => e.key === "adbreak") ?? null
  const { counts, today, week } = data
  const marginPct = week.revenue > 0 ? Math.round((week.margin / week.revenue) * 100) : 0

  const queues = [
    { label: "Publisher approvals", count: counts.pendingPublishers, href: "/dashboard/requests", icon: ClipboardList, cta: "Review publishers" },
    { label: "Conversions to review", count: counts.pendingConversions, href: "/dashboard/conversions", icon: CheckCircle, cta: "Review conversions" },
    { label: "Payout requests", count: counts.openPayouts, href: "/dashboard/payouts", icon: Wallet, cta: "Pay publishers" },
    { label: "Network sync errors", count: counts.networkErrors, href: "/dashboard/networks", icon: AlertTriangle, cta: "Fix networks", danger: true },
  ]

  return (
    <div className="portal-enter space-y-5">
      <PageHero
        size="compact"
        eyebrow="Admin"
        icon={LayoutDashboard}
        title="Command center"
        description="Everything that needs you, and how the platform is doing."
        actions={
          <>
            <Button asChild variant="glass" size="sm">
              <Link href="/dashboard/affiliates/new">
                <UserPlus /> Add publisher
              </Link>
            </Button>
            <Button asChild variant="glass" size="sm">
              <Link href="/dashboard/networks">
                <RefreshCw /> Sync AdBreak
              </Link>
            </Button>
            <Button asChild variant="glass" size="icon-sm" aria-label="Settings">
              <Link href="/dashboard/settings">
                <Settings />
              </Link>
            </Button>
          </>
        }
      >
        <p className="mb-2.5 text-[12.5px] font-medium text-white/50">Last 7 days</p>
        <HeroStats>
          <HeroStat label="Revenue" value={money(week.revenue)} />
          <HeroStat label="Paid to publishers" value={money(week.payout)} />
          <HeroStat label="Your margin" value={money(week.margin)} tone="good" hint={`${marginPct}% of revenue`} />
          <HeroStat label="Conversions" value={week.conversions.toLocaleString("en-US")} hint="Counted" />
        </HeroStats>
      </PageHero>

      {/* Queues */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {queues.map((q) => {
          const hot = q.count > 0
          return (
            <Link
              key={q.label}
              href={q.href}
              className={cn(
                "pressable group rounded-[22px] p-4 ring-1 sm:p-5",
                hot ? (q.danger ? "bg-rose-50 ring-rose-200" : "bg-amber-50 ring-amber-200") : "bg-white ring-[#0B0A1F]/[0.06] shadow-[0_14px_34px_-30px_rgba(11,10,31,0.35)]",
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl",
                    hot ? (q.danger ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-700") : "bg-[#0B0A1F]/[0.05] text-[#0B0A1F]/50",
                  )}
                >
                  <q.icon className="h-4 w-4" />
                </span>
                <ArrowUpRight className="h-4 w-4 text-[#0B0A1F]/30 transition group-hover:text-[#0B0A1F]" />
              </div>
              <p className="mt-3 text-[30px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{q.count}</p>
              <p className="mt-2 truncate text-[13px] font-semibold">{q.label}</p>
              <p className={cn("mt-0.5 truncate text-[12px]", hot ? "text-[#0B0A1F]/70" : "text-[#6B6A80]")}>{hot ? q.cta : "All clear"}</p>
            </Link>
          )
        })}
      </div>

      <StatGrid>
        <StatTile icon={DollarSign} tone="violet" label="Revenue today" value={money(today.revenue)} />
        <StatTile icon={TrendingUp} tone="green" label="Margin today" value={money(today.margin)} />
        <StatTile icon={CheckCircle} tone="sky" label="Conversions today" value={today.conversions.toLocaleString("en-US")} />
        <StatTile icon={MousePointerClick} tone="amber" label="Clicks today" value={today.clicks.toLocaleString("en-US")} />
      </StatGrid>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        {/* Live activity */}
        <div className="rounded-[24px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)] sm:p-6">
          <div className="flex items-center justify-between">
            <p className="text-[17px] font-semibold tracking-[-0.02em]">Latest conversions</p>
            <Link href="/dashboard/conversions" className="text-[13px] font-semibold text-brand-700 hover:underline">
              View all
            </Link>
          </div>
          {data.recent.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No conversions yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/[0.06]">
              {data.recent.map((r) => (
                <li key={r.id} className="relative flex items-center gap-3 py-3">
                  <Link href={`/dashboard/conversions?open=${r.id}`} className="absolute inset-0 rounded-xl" aria-label={`Open conversion ${r.id}`} />
                  <OfferIcon src={r.offerImage} name={r.offerName} className="h-10 w-10 shrink-0 rounded-xl text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{r.offerName}</p>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {r.affiliateId ? (
                        <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="relative z-10 hover:underline">
                          {r.affiliateName || `Publisher ${r.affiliateId}`}
                        </Link>
                      ) : (
                        "Unmatched"
                      )}{" "}
                      · {ago(r.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-semibold tabular-nums">{money(r.payout)}</p>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset", STATUS_TONE[r.status] || STATUS_TONE.pending)}>
                      {r.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-[24px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)] sm:p-6">
            <p className="text-[17px] font-semibold tracking-[-0.02em]">Top publishers · 7 days</p>
            {data.topPublishers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.topPublishers.map((p, i) => (
                  <li key={p.affiliateId}>
                    <Link href={`/dashboard/affiliates/${p.affiliateId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-canvas">
                      <span className="w-4 text-center text-[13px] font-semibold text-muted-foreground">{i + 1}</span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-[13px] font-semibold text-brand-700">
                        {(p.name || "?").charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{p.name || `Publisher ${p.affiliateId}`}</span>
                      <span className="text-right text-[13px]">
                        <span className="block font-semibold tabular-nums">{money(p.payout)}</span>
                        <span className="block text-muted-foreground">{p.conversions} conv.</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[24px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)] sm:p-6">
            <p className="text-[17px] font-semibold tracking-[-0.02em]">Top offers · 7 days</p>
            {data.topOffers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.topOffers.map((o) => (
                  <li key={o.offerId}>
                    <Link href={`/dashboard/offers/${o.offerId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-canvas">
                      <OfferIcon src={o.image} name={o.name} className="h-9 w-9 shrink-0 rounded-xl text-xs" />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{o.name}</span>
                      <span className="text-right text-[13px]">
                        <span className="block font-semibold tabular-nums">{money(o.revenue)}</span>
                        <span className="block text-muted-foreground">{o.conversions} conv.</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Networks */}
      <div className="rounded-[24px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)] sm:p-6">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-[16px] font-semibold">
            <Network className="h-4 w-4 text-brand-600" /> AdBreak Media
          </p>
          <Link href="/dashboard/networks" className="text-[13px] font-semibold text-brand-700 hover:underline">
            Open AdBreak Media
          </Link>
        </div>
        {!adbreak ? (
          <p className="mt-4 text-sm text-muted-foreground">Couldn&apos;t load AdBreak Media right now.</p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <div className={cn("rounded-2xl p-4 ring-1", adbreak.status === "serving" ? "bg-[#F7F6FC] ring-ink/[0.05]" : "bg-amber-50 ring-amber-200")}>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[14px] font-semibold">AdBreak Media</p>
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", adbreak.status === "serving" ? "bg-emerald-500" : adbreak.paused ? "bg-slate-300" : "bg-amber-500")} />
              </div>
              <p className="mt-1 text-[12px] text-muted-foreground">
                {adbreak.paused ? "Paused" : adbreak.status === "needs-setup" ? "Needs its API keys" : `Offers updated ${ago(adbreak.lastSyncedAt)}`}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F6FC] p-4 ring-1 ring-ink/[0.05]">
              <p className="text-[12px] text-muted-foreground">Live offers</p>
              <p className="text-[18px] font-semibold tabular-nums">{adbreak.offersActive.toLocaleString("en-US")}</p>
            </div>
            <div className="rounded-2xl bg-[#F7F6FC] p-4 ring-1 ring-ink/[0.05]">
              <p className="text-[12px] text-muted-foreground">Conversions, 30 days</p>
              <p className="text-[18px] font-semibold tabular-nums">{adbreak.conversions30d.toLocaleString("en-US")}</p>
            </div>
            <div className="rounded-2xl bg-[#F7F6FC] p-4 ring-1 ring-ink/[0.05]">
              <p className="text-[12px] text-muted-foreground">Revenue, 30 days</p>
              <p className="text-[18px] font-semibold tabular-nums">{formatMoney(adbreak.revenue30d)}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
