import { formatMoney } from "@/lib/money"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle,
  ClipboardList,
  Crown,
  DollarSign,
  Gift,
  LayoutDashboard,
  MousePointerClick,
  Network,
  PartyPopper,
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
import { IconTile, XpBar, type Tone } from "@/components/fun/kit"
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
  approved: "bg-[#E3FBF1] text-[#067A55]",
  pending: "bg-[#FFF3C4] text-[#8A5A00]",
  rejected: "bg-[#FFE4EC] text-[#BE123C]",
}

/** Gold, silver and bronze rank badges for the leaderboards. */
const RANK_STYLE = [
  "bg-[linear-gradient(135deg,#FFE680,#FFB800)] text-[#6B4300] shadow-[0_3px_0_#D98E00]",
  "bg-[linear-gradient(135deg,#F1F3F8,#C4CBD8)] text-[#3C4458] shadow-[0_3px_0_#9AA3B5]",
  "bg-[linear-gradient(135deg,#FFC89A,#E58A4E)] text-[#5E2C08] shadow-[0_3px_0_#B8642C]",
]

function RankBadge({ rank }: { rank: number }) {
  const style = RANK_STYLE[rank - 1]
  return (
    <span
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[14px] font-semibold",
        style ?? "bg-[#F3EFFF] text-[#5537EE]",
      )}
    >
      {rank === 1 ? <Crown className="h-4 w-4" /> : rank}
    </span>
  )
}

export default async function CommandCenterPage() {
  const [data, hub] = await Promise.all([getCommandCenter(), getNetworkHub().catch(() => null)])
  const adbreak = hub?.entries.find((e) => e.key === "adbreak") ?? null
  const { counts, today, week } = data
  const marginPct = week.revenue > 0 ? Math.round((week.margin / week.revenue) * 100) : 0

  const queues: { label: string; count: number; href: string; icon: typeof Wallet; cta: string; tone: Tone; danger?: boolean }[] = [
    { label: "Publisher approvals", count: counts.pendingPublishers, href: "/dashboard/requests", icon: ClipboardList, cta: "Review publishers", tone: "candy" },
    { label: "Conversions to review", count: counts.pendingConversions, href: "/dashboard/conversions", icon: CheckCircle, cta: "Review conversions", tone: "violet" },
    { label: "Payout requests", count: counts.openPayouts, href: "/dashboard/payouts", icon: Wallet, cta: "Pay publishers", tone: "coin" },
    { label: "Network sync errors", count: counts.networkErrors, href: "/dashboard/networks", icon: AlertTriangle, cta: "Fix networks", tone: "sun", danger: true },
  ]
  const clearQueues = queues.filter((q) => q.count === 0).length
  const waiting = queues.reduce((sum, q) => sum + q.count, 0)

  return (
    <div className="portal-enter space-y-5 sm:space-y-6">
      <PageHero
        size="compact"
        eyebrow="Admin"
        icon={LayoutDashboard}
        title="Command center"
        description={
          waiting > 0
            ? `${waiting.toLocaleString("en-US")} ${waiting === 1 ? "item needs" : "items need"} you today. Here's how the platform is doing.`
            : "Nothing is waiting on you. Here's how the platform is doing."
        }
        actions={
          <>
            <Button asChild size="sm">
              <Link href="/dashboard/affiliates/new">
                <UserPlus /> Add publisher
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/networks">
                <RefreshCw /> Sync AdBreak
              </Link>
            </Button>
            <Button asChild variant="outline" size="icon-sm" aria-label="Settings">
              <Link href="/dashboard/settings">
                <Settings />
              </Link>
            </Button>
          </>
        }
      >
        <p className="mb-2.5 text-[12px] font-extrabold uppercase tracking-[0.06em] text-white/75">Last 7 days</p>
        <HeroStats>
          <HeroStat label="Revenue" value={money(week.revenue)} />
          <HeroStat label="Paid to publishers" value={money(week.payout)} />
          <HeroStat label="Your margin" value={money(week.margin)} tone="good" hint={`${marginPct}% of revenue`} />
          <HeroStat label="Conversions" value={week.conversions.toLocaleString("en-US")} hint="Counted" />
        </HeroStats>
      </PageHero>

      {/* To-do queues */}
      <section aria-label="Your to-do list">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <h2 className="font-display text-[21px] font-semibold text-[#1C1442]">Your to-do list</h2>
            <p className="text-[13px] font-semibold text-[#6B6589]">Clear every queue to hit inbox zero</p>
          </div>
          <XpBar
            className="w-full sm:w-[260px]"
            value={clearQueues}
            max={queues.length}
            fill="mint"
            label="Queues clear"
            right={`${clearQueues}/${queues.length}`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {queues.map((q) => {
            const hot = q.count > 0
            return (
              <Link
                key={q.label}
                href={q.href}
                className={cn(
                  "group relative flex min-w-0 flex-col rounded-[24px] border-2 p-4 transition-transform hover:-translate-y-0.5 active:translate-y-0 sm:p-5",
                  hot
                    ? q.danger
                      ? "border-[#FFC7D6] bg-[#FFF3F6] shadow-[0_4px_0_#FFC7D6]"
                      : "border-[#FFE29A] bg-[#FFFBEB] shadow-[0_4px_0_#FFE29A]"
                    : "border-[#EEE9FD] bg-white shadow-[0_4px_0_#EEE9FD]",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  {hot ? (
                    <IconTile icon={q.icon} tone={q.danger ? "candy" : q.tone} size="sm" />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCFBEF] text-[#067A55] shadow-[0_3px_0_#B5EFD7]">
                      <Check className="h-[18px] w-[18px]" />
                    </span>
                  )}
                  <ArrowUpRight className="h-4 w-4 text-[#1C1442]/30 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#5537EE]" />
                </div>
                <p className={cn("mt-3 font-display text-[32px] font-semibold leading-none tabular-nums", hot ? "text-[#1C1442]" : "text-[#1C1442]/35")}>{q.count}</p>
                <p className="mt-2 truncate text-[13.5px] font-extrabold text-[#1C1442]">{q.label}</p>
                <span
                  className={cn(
                    "mt-2 inline-flex w-fit max-w-full items-center gap-1 truncate rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold",
                    hot ? (q.danger ? "bg-[#FFE4EC] text-[#BE123C]" : "bg-[#FFF3C4] text-[#8A5A00]") : "bg-[#E3FBF1] text-[#067A55]",
                  )}
                >
                  {hot ? q.cta : "All clear"}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <StatGrid>
        <StatTile icon={DollarSign} tone="violet" label="Revenue today" value={money(today.revenue)} />
        <StatTile icon={TrendingUp} tone="green" label="Margin today" value={money(today.margin)} />
        <StatTile icon={CheckCircle} tone="sky" label="Conversions today" value={today.conversions.toLocaleString("en-US")} />
        <StatTile icon={MousePointerClick} tone="amber" label="Clicks today" value={today.clicks.toLocaleString("en-US")} />
      </StatGrid>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr] xl:gap-6">
        <Panel
          title="Latest conversions"
          description="Live activity across every publisher"
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/dashboard/conversions">
                View all <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="px-2.5 sm:px-3"
        >
          {data.recent.length === 0 ? (
            <EmptyState icon={Gift} title="No conversions yet" description="As soon as a publisher's user completes an offer, it shows up here." />
          ) : (
            <ul className="space-y-1">
              {data.recent.map((r) => (
                <li key={r.id} className="relative flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-[#F8F5FF]">
                  <Link href={`/dashboard/conversions?open=${r.id}`} className="absolute inset-0 rounded-2xl" aria-label={`Open conversion ${r.id}`} />
                  <OfferIcon src={r.offerImage} name={r.offerName} className="h-10 w-10 shrink-0 rounded-xl text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-extrabold text-[#1C1442]">{r.offerName}</p>
                    <p className="truncate text-[12.5px] font-semibold text-[#6B6589]">
                      {r.affiliateId ? (
                        <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="relative z-10 hover:text-[#5537EE] hover:underline">
                          {r.affiliateName || `Publisher ${r.affiliateId}`}
                        </Link>
                      ) : (
                        "Unmatched"
                      )}{" "}
                      · {ago(r.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <p className="font-display text-[15px] font-semibold tabular-nums text-[#1C1442]">{money(r.payout)}</p>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-extrabold capitalize", STATUS_TONE[r.status] || STATUS_TONE.pending)}>
                      {r.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-5 xl:space-y-6">
          <Panel
            title="Leaderboard"
            description="Top publishers by earnings, last 7 days"
            action={
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3C4] px-2.5 py-1 text-[12px] font-extrabold text-[#7A4B00] shadow-[0_2px_0_#F5D98A]">
                <Crown className="h-3.5 w-3.5" /> 7 days
              </span>
            }
          >
            {data.topPublishers.length === 0 ? (
              <p className="rounded-2xl bg-[#F8F5FF] px-4 py-6 text-center text-[13.5px] font-semibold text-[#6B6589]">No publisher earnings this week yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.topPublishers.map((p, i) => (
                  <li key={p.affiliateId}>
                    <Link
                      href={`/dashboard/affiliates/${p.affiliateId}`}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border-2 px-2.5 py-2 transition-colors",
                        i === 0 ? "border-[#FFE29A] bg-[#FFFBEB] hover:bg-[#FFF6D6]" : "border-transparent hover:bg-[#F8F5FF]",
                      )}
                    >
                      <RankBadge rank={i + 1} />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold text-[#1C1442]">{p.name || `Publisher ${p.affiliateId}`}</span>
                      <span className="text-right text-[12.5px]">
                        <span className="block font-display text-[15px] font-semibold tabular-nums text-[#1C1442]">{money(p.payout)}</span>
                        <span className="block font-semibold text-[#6B6589]">{p.conversions} conv.</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Top offers" description="Most revenue, last 7 days">
            {data.topOffers.length === 0 ? (
              <p className="rounded-2xl bg-[#F8F5FF] px-4 py-6 text-center text-[13.5px] font-semibold text-[#6B6589]">No offer revenue this week yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {data.topOffers.map((o, i) => (
                  <li key={o.offerId}>
                    <Link href={`/dashboard/offers/${o.offerId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-[#F8F5FF]">
                      <span className="w-5 text-center font-display text-[14px] font-semibold text-[#1C1442]/40">{i + 1}</span>
                      <OfferIcon src={o.image} name={o.name} className="h-9 w-9 shrink-0 rounded-xl text-xs" />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-extrabold text-[#1C1442]">{o.name}</span>
                      <span className="text-right text-[12.5px]">
                        <span className="block font-display text-[15px] font-semibold tabular-nums text-[#1C1442]">{money(o.revenue)}</span>
                        <span className="block font-semibold text-[#6B6589]">{o.conversions} conv.</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      {/* Networks */}
      <Panel
        title="AdBreak Media"
        description="Your connected offer network"
        icon={Network}
        action={
          <Button asChild variant="secondary" size="sm">
            <Link href="/dashboard/networks">
              Open network <ArrowRight />
            </Link>
          </Button>
        }
      >
        {!adbreak ? (
          <p className="rounded-2xl bg-[#F8F5FF] px-4 py-5 text-[13.5px] font-semibold text-[#6B6589]">Couldn&apos;t load AdBreak Media right now.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div
              className={cn(
                "rounded-[20px] border-2 p-4",
                adbreak.status === "serving" ? "border-[#C9F2E1] bg-[#F1FCF7]" : "border-[#FFE29A] bg-[#FFFBEB]",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[14px] font-extrabold text-[#1C1442]">Status</p>
                <span
                  className={cn(
                    "h-3 w-3 shrink-0 rounded-full",
                    adbreak.status === "serving" ? "bg-[#12B886] shadow-[0_0_0_4px_rgba(18,184,134,0.18)]" : adbreak.paused ? "bg-slate-300" : "bg-[#FFB020] shadow-[0_0_0_4px_rgba(255,176,32,0.2)]",
                  )}
                />
              </div>
              <p className="mt-1 text-[12.5px] font-semibold text-[#6B6589]">
                {adbreak.paused ? "Paused" : adbreak.status === "needs-setup" ? "Needs its API keys" : `Offers updated ${ago(adbreak.lastSyncedAt)}`}
              </p>
            </div>
            {[
              { label: "Live offers", value: adbreak.offersActive.toLocaleString("en-US") },
              { label: "Conversions, 30 days", value: adbreak.conversions30d.toLocaleString("en-US") },
              { label: "Revenue, 30 days", value: formatMoney(adbreak.revenue30d) },
            ].map((m) => (
              <div key={m.label} className="rounded-[20px] border-2 border-[#EEE9FD] bg-[#FBFAFF] p-4">
                <p className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#1C1442]/50">{m.label}</p>
                <p className="mt-1 font-display text-[22px] font-semibold tabular-nums text-[#1C1442]">{m.value}</p>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {waiting === 0 && (
        <div className="flex items-center justify-center gap-2 pb-2 text-[13px] font-bold text-[#067A55]">
          <PartyPopper className="h-4 w-4" /> Inbox zero. Nice work!
        </div>
      )}
    </div>
  )
}
