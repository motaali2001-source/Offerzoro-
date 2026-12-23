import Link from "next/link"
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle, CheckCircle2, ClipboardList, Gift, LayoutDashboard, RefreshCw, Scale, MessagesSquare, Settings, ShieldAlert, Undo2, Wallet, Webhook } from "lucide-react"
import { getCommandCenter } from "@/app/actions/admin-console"
import { getNetworkHub } from "@/app/actions/network-hub"
import { OfferIcon } from "@/components/home/offer-icon"
import { CopySignUpLink } from "@/components/admin/copy-signup-link"
import { MoneyChart } from "@/components/admin/money-chart"
import { Button } from "@/components/ui/button"
import { EmptyState, HeroStat, HeroStats, PageHero, Panel, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"
import { areaForPath, canArea, getAdminIdentity, TEAM_INFO } from "@/lib/ops/access"
import { SupportSnapshot, supportSnapshot } from "@/components/admin/support-snapshot"
import { programsSnapshot } from "@/lib/programs/snapshot"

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

const STATUS: Record<string, { label: string; tone: string }> = {
  approved: { label: "Approved", tone: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" },
  pending: { label: "Pending", tone: "bg-[#FFC857]/[0.12] text-[#FFC857]" },
  rejected: { label: "Rejected", tone: "bg-white/[0.04] text-[#A3A1B5]" },
  chargeback: { label: "Reversed", tone: "bg-[#FF8A80]/[0.12] text-[#FF8A80]" },
}

/** "+12% vs last week" style hint. */
function change(now: number, before: number) {
  if (before <= 0) return now > 0 ? "New this week" : "No change"
  const pct = Math.round(((now - before) / before) * 100)
  if (pct === 0) return "Same as last week"
  return (
    <span className={cn("inline-flex items-center gap-0.5", pct > 0 ? "text-[#89ffce]" : "text-[#ffe2df]")}>
      {pct > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {Math.abs(pct)}% vs last week
    </span>
  )
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ denied?: string; welcome?: string }> }) {
  const [{ denied, welcome }, me] = await Promise.all([searchParams, getAdminIdentity()])
  const [data, hub] = await Promise.all([getCommandCenter(), getNetworkHub().catch(() => null)])
  const team = me?.team ?? "owner"
  // Support doesn't work with money; their home is chats and approvals.
  const showMoney = team !== "support"
  const [support, programs] = await Promise.all([
    supportSnapshot(me?.userId ?? "", team),
    canArea(team, "programs") ? programsSnapshot().catch(() => null) : Promise.resolve(null),
  ])
  const adbreak = hub?.entries.find((e) => e.key === "adbreak") ?? null
  const { counts, week, previousWeek, today, snapshot } = data
  const marginPct = week.approved.revenue > 0 ? Math.round((week.approved.margin / week.approved.revenue) * 100) : 0

  const queues: { label: string; detail: string; count: number; href: string; icon: typeof Wallet; cta: string; danger?: boolean }[] = [
    { label: "Support chats", detail: "Waiting for a reply from you or your team", count: support.mine + support.unassigned, href: "/dashboard/support", icon: MessagesSquare, cta: "Reply" },
    { label: "Publisher approvals", detail: "New publishers waiting for review", count: counts.pendingPublishers, href: "/dashboard/affiliates?status=pending", icon: ClipboardList, cta: "Review" },
    { label: "Conversions to review", detail: "Pending conversions to approve or reject", count: counts.pendingConversions, href: "/dashboard/conversions", icon: CheckCircle, cta: "Review" },
    { label: "Payout requests", detail: `${money(snapshot.openRequests.amount)} requested`, count: counts.openPayouts, href: "/dashboard/payouts", icon: Wallet, cta: "Pay" },
    { label: "Failed postbacks", detail: "Publisher postbacks that gave up (7 days)", count: counts.failedPostbacks, href: "/dashboard/postbacks", icon: Webhook, cta: "Retry", danger: true },
    { label: "Network sync errors", detail: "AdBreak didn't update", count: counts.networkErrors, href: "/dashboard/networks", icon: AlertTriangle, cta: "Fix", danger: true },
    { label: "Balance mismatches", detail: "Stored balance differs from conversions and payouts", count: data.mismatchCount, href: "#balances", icon: Scale, cta: "Check", danger: true },
    {
      label: "Reversals to take back",
      detail: `${money(data.heldReversals.amount)} still on publisher balances`,
      count: data.heldReversals.count,
      href: "/dashboard/conversions?tab=reversed",
      icon: Undo2,
      cta: "Take back",
      danger: true,
    },
  ].filter((q) => (q.href.startsWith("#") ? showMoney && (canArea(team, "payouts") || canArea(team, "publishers")) : canArea(team, areaForPath(q.href.split("?")[0]))))
  const waiting = queues.reduce((sum, q) => sum + q.count, 0)
  const open = queues.filter((q) => q.count > 0)
  // Always show the everyday queues; problem queues only when they have work.
  const visibleQueues = queues.filter((q, i) => i < 3 || q.count > 0)
    .sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || Number(!!b.danger) - Number(!!a.danger))

  return (
    <div className="portal-enter space-y-6">
      {(denied || welcome) && (
        <div className={cn("flex items-start gap-3 rounded-xl px-4 py-3 text-[13.5px]", denied ? "bg-[#FFC857]/[0.12] text-[#FFC857]" : "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]")}>
          {denied ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <p>
            {denied
              ? `Your role (${TEAM_INFO[team].label}) can't open that page. Ask an owner if you need it.`
              : `Welcome to the team! You're signed in as ${TEAM_INFO[team].label}. The menu shows everything your role can use.`}
          </p>
        </div>
      )}
      <PageHero
        className="oz-overview"
        eyebrow={TEAM_INFO[team].label}
        icon={LayoutDashboard}
        title={showMoney ? "Marketplace overview" : "Support overview"}
        description={showMoney ? "Approved conversions over the last 7 days" : "Chat activity and publisher approvals"}
        actions={
          <>
            {team === "owner" && (
              <Button asChild variant="outline" size="icon" aria-label="Settings">
                <Link href="/dashboard/settings">
                  <Settings />
                </Link>
              </Button>
            )}
            {(team === "owner" || team === "offers") && (
              <Button asChild variant="outline">
                <Link href="/dashboard/networks">
                  <RefreshCw /> Sync AdBreak
                </Link>
              </Button>
            )}
            <CopySignUpLink />
          </>
        }
      >
        {showMoney ? (
        <HeroStats>
          <HeroStat trend={data.daily.slice(-7).map((d) => d.revenue)} label="Revenue" value={money(week.approved.revenue)} hint={change(week.approved.revenue, previousWeek.approved.revenue)} />
          <HeroStat trend={data.daily.slice(-7).map((d) => d.earnings)} label="Publisher earnings" value={money(week.approved.earnings)} hint="After margin" />
          <HeroStat trend={data.daily.slice(-7).map((d) => d.margin)} label="Your margin" value={money(week.approved.margin)} tone="good" hint={`${marginPct}% of revenue`} />
          <HeroStat
            label="Approved conversions"
            trend={data.daily.slice(-7).map((d) => d.conversions)}
            value={week.approved.conversions.toLocaleString("en-US")}
            hint={week.pending.conversions ? `+${week.pending.conversions} pending (${money(week.pending.revenue)} revenue)` : "None pending"}
          />
        </HeroStats>
        ) : (
          <HeroStats>
            <HeroStat label="Chats waiting on you" value={String(support.mine)} hint={support.mine ? "Reply from Support chats" : "All answered"} tone={support.mine ? "warn" : undefined} />
            <HeroStat label="Unassigned in your queue" value={String(support.unassigned)} hint="Nobody online was free" />
            <HeroStat label="Resolved today" value={String(support.resolvedToday)} tone="good" />
            <HeroStat label="Pending approvals" value={String(counts.pendingPublishers)} hint="New publishers to review" />
          </HeroStats>
        )}
      </PageHero>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {showMoney ? (
        <Panel
          title="Revenue · 14 days"
          description={`Today so far: ${money(today.approved.revenue)} revenue, ${today.approved.conversions} approved, ${today.clicks.toLocaleString("en-US")} clicks`}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/statistics">
                Reports <ArrowRight />
              </Link>
            </Button>
          }
        >
          <MoneyChart days={data.daily} />
        </Panel>
        ) : (
          <SupportSnapshot data={support} />
        )}

        <Panel
          className="scroll-mt-24 max-xl:order-first"
          id="attention"
          title="Needs attention"
          action={<span className="rounded-lg bg-oz-brand-soft px-2.5 py-1 text-[13px] font-semibold text-oz-brand-ink">{waiting} pending</span>}
          description={open.length > 0 ? `${open.length} ${open.length === 1 ? "queue has" : "queues have"} work waiting` : "Every queue is clear"}
          bodyClassName="px-0 pb-1"
        >
          <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            {visibleQueues.map((q) => {
              const hot = q.count > 0
              return (
                <li key={q.label}>
                  <Link href={q.href} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-white/[0.025]">
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                        !hot ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" : q.danger ? "bg-[#FF8A80]/[0.12] text-[#FF8A80]" : "bg-[#8B6CFF]/[0.12] text-[#B9A9FF]",
                      )}
                    >
                      {hot ? <q.icon className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-[#ECEBF5]">{q.label}</span>
                      <span className="block truncate text-[12.5px] text-[#A3A1B5]">{hot ? q.detail : "All clear"}</span>
                    </span>
                    <span
                      className={cn(
                        "min-w-8 rounded-full px-2 py-0.5 text-center text-[12.5px] font-semibold tabular-nums",
                        !hot ? "bg-white/[0.04] text-[#8A889C]" : q.danger ? "bg-[#FF8A80]/[0.12] text-[#FF8A80]" : "bg-[#8B6CFF] text-white",
                      )}
                    >
                      {q.count}
                    </span>
                    <span className={cn("hidden min-w-16 whitespace-nowrap text-right text-[13px] font-medium min-[480px]:block", hot ? "text-[#B9A9FF]" : "text-transparent")}>{q.cta} →</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      {showMoney && (
      <StatGrid>
        <StatTile icon={Wallet} tone="violet" label="Owed to publishers" value={money(snapshot.owed)} hint="Balances they can withdraw now" />
        <StatTile icon={ClipboardList} tone="amber" label="Payout requests" value={money(snapshot.openRequests.amount)} hint={`${snapshot.openRequests.count} waiting to be paid`} />
        <StatTile icon={CheckCircle} tone="green" label="Paid out · 7 days" value={money(week.paidOut.amount)} hint={`${week.paidOut.count} payout${week.paidOut.count === 1 ? "" : "s"} completed`} />
        <StatTile
          icon={Undo2}
          tone="rose"
          label="Reversed by AdBreak · 7 days"
          value={money(week.reversed.revenue)}
          hint={week.reversed.conversions ? `${week.reversed.conversions} conversions, ${money(week.reversed.earnings)} taken back` : "No reversals"}
        />
      </StatGrid>
      )}

      {showMoney && (
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel
          title="Latest conversions"
          description="Every status, newest first"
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
            <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {data.recent.map((r) => {
                const st = STATUS[r.status] ?? STATUS.pending
                return (
                  <li key={r.id} className="relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.025]">
                    <Link href={`/dashboard/conversions?open=${r.id}`} className="absolute inset-0" aria-label={`Open conversion ${r.id}`} />
                    <OfferIcon src={r.offerImage} name={r.offerName} className="h-9 w-9 shrink-0 rounded-lg text-[13px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-[#ECEBF5]">{r.offerName}</p>
                      <p className="truncate text-[12.5px] text-[#A3A1B5]">
                        {r.affiliateId ? (
                          <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="relative z-10 hover:text-[#B9A9FF] hover:underline">
                            {r.affiliateName || `Publisher ${r.affiliateId}`}
                          </Link>
                        ) : (
                          "Unmatched"
                        )}{" "}
                        · {ago(r.createdAt)}
                      </p>
                    </div>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", st.tone)}>{st.label}</span>
                    <span className="hidden w-20 text-right text-[12.5px] tabular-nums text-[#8A889C] sm:block" title="Revenue from the network">
                      {money(r.revenue)}
                    </span>
                    <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#ECEBF5]" title="Publisher earns">
                      {money(r.payout)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {programs && (
            <Panel
              title="Levels & referrals"
              description="This month"
              action={
                <Link href="/dashboard/programs" className="text-[13px] font-semibold text-[#B9A9FF] hover:underline">
                  Open
                </Link>
              }
            >
              <dl className="grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <dt className="text-[#A3A1B5]">Level bonuses</dt>
                  <dd className="text-[18px] font-semibold tabular-nums text-[#ECEBF5]">{formatMoney(programs.bonus)}</dd>
                  <dd className="text-[12px] text-[#A3A1B5]">
                    {programs.levelsOn ? `${programs.earningBonus} publisher${programs.earningBonus === 1 ? "" : "s"} earning one` : "Levels are off"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#A3A1B5]">Joined by invite</dt>
                  <dd className="text-[18px] font-semibold tabular-nums text-[#ECEBF5]">{programs.signups}</dd>
                  <dd className="text-[12px] text-[#A3A1B5]">{programs.referralsOn ? `${formatMoney(programs.referralPaid)} paid to referrers` : "Referrals are off"}</dd>
                </div>
              </dl>
            </Panel>
          )}
          <Panel title="Top publishers" description="By earnings, last 7 days" bodyClassName="px-0 pb-1">
            {data.topPublishers.length === 0 ? (
              <p className="mx-5 mb-4 rounded-lg bg-white/[0.03] px-4 py-5 text-center text-[13.5px] text-[#A3A1B5]">No approved earnings this week yet.</p>
            ) : (
              <ol className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {data.topPublishers.map((p, i) => (
                  <li key={p.key}>
                    <Link href={`/dashboard/affiliates/${p.key}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.025]">
                      <span className="w-5 text-[13px] font-medium tabular-nums text-[#8A889C]">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#ECEBF5]">{p.label}</span>
                      <span className="text-[12.5px] text-[#A3A1B5]">{p.conversions} conv.</span>
                      <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#ECEBF5]">{money(p.earnings)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Top offers" description="By revenue, last 7 days" bodyClassName="px-0 pb-1">
            {data.topOffers.length === 0 ? (
              <p className="mx-5 mb-4 rounded-lg bg-white/[0.03] px-4 py-5 text-center text-[13.5px] text-[#A3A1B5]">No approved revenue this week yet.</p>
            ) : (
              <ol className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {data.topOffers.map((o) => (
                  <li key={o.key}>
                    <Link href={`/dashboard/offers/${o.key}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.025]">
                      <OfferIcon src={o.image} name={o.label} className="h-8 w-8 shrink-0 rounded-lg text-xs" />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#ECEBF5]">{o.label}</span>
                      <span className="text-[12.5px] text-[#A3A1B5]">{o.conversions} conv.</span>
                      <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#ECEBF5]">{money(o.revenue)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel
            title="AdBreak Media"
            description="Your offer network"
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/networks">
                  Open <ArrowRight />
                </Link>
              </Button>
            }
          >
            {!adbreak ? (
              <p className="rounded-lg bg-white/[0.03] px-4 py-5 text-[13.5px] text-[#A3A1B5]">Couldn&apos;t load AdBreak Media right now.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.03] px-3.5 py-3">
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", adbreak.status === "serving" ? "bg-[#4BE3B0]" : adbreak.paused ? "bg-[#B4B8C5]" : "bg-[#FFC857]")} />
                  <span className="text-[13.5px] font-medium text-[#ECEBF5]">
                    {adbreak.paused ? "Paused" : adbreak.status === "serving" ? "Serving offers" : adbreak.status === "needs-setup" ? "Needs its API keys" : "Check status"}
                  </span>
                  <span className="ml-auto text-[12.5px] text-[#A3A1B5]">{adbreak.paused ? "" : `Updated ${ago(adbreak.lastSyncedAt)}`}</span>
                </div>
                <dl className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Live offers", value: adbreak.offersActive.toLocaleString("en-US") },
                    { label: "Approved · 30d", value: adbreak.conversions30d.toLocaleString("en-US") },
                    { label: "Revenue · 30d", value: formatMoney(adbreak.revenue30d) },
                  ].map((m) => (
                    <div key={m.label} className="rounded-lg border border-white/[0.08] px-3 py-2.5">
                      <dt className="truncate text-[12px] text-[#A3A1B5]">{m.label}</dt>
                      <dd className="mt-0.5 truncate text-[16px] font-semibold tabular-nums text-[#ECEBF5]">{m.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </Panel>
        </div>
      </div>
      )}

      {showMoney && data.mismatchCount > 0 && (
        <Panel
          id="balances"
          icon={Scale}
          title={`Balance check: ${data.mismatchCount} publisher${data.mismatchCount === 1 ? "" : "s"} to look at`}
          description="Their stored balance doesn't match approved earnings minus payouts. Open a publisher to see the numbers and fix it."
          bodyClassName="px-0 pb-1"
        >
          <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            {data.mismatches.map((m) => (
              <li key={m.affiliateId}>
                <Link href={`/dashboard/affiliates/${m.affiliateId}#balance`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-white/[0.025]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-[#ECEBF5]">{m.name}</span>
                    <span className="block truncate text-[12.5px] text-[#A3A1B5]">{m.email}</span>
                  </span>
                  <span className="text-[12.5px] text-[#A3A1B5]">
                    Stored <b className="font-semibold tabular-nums text-[#ECEBF5]">{money(m.stored.available)}</b> · should be{" "}
                    <b className="font-semibold tabular-nums text-[#ECEBF5]">{money(m.expected.available)}</b>
                  </span>
                  <span className={cn("w-24 text-right text-[13px] font-semibold tabular-nums", m.diff > 0 ? "text-[#FF8A80]" : "text-[#FFC857]")}>
                    {m.diff > 0 ? "+" : ""}
                    {money(m.diff)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
