import Link from "next/link"
import { ArrowRight, CalendarClock, Gift, LayoutGrid, PauseCircle, ShieldAlert, StickyNote, Users, Wallet } from "lucide-react"
import { getPublisherAdmin } from "@/app/actions/publisher-admin"
import { getPublisherRisk } from "@/app/actions/fraud"
import { AdminAffiliatePostback } from "@/components/affiliates/admin-affiliate-postback"
import { BalanceCheck, PublisherActions } from "@/components/admin/publisher-actions"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, HeroStat, HeroStats, Panel } from "@/components/shared/ui-kit"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"
import { AdminNoteEditor, PublisherOpsMenu, TagPills } from "@/components/admin/publisher-ops"
import { getPublisherExtras } from "@/app/actions/publisher-ops"
import { can, getAdminIdentity } from "@/lib/ops/access"
import { formatRunDate } from "@/lib/payouts/config"
import { trafficLabel } from "@/lib/publisher/account-options"
import { getPublisherPrograms } from "@/app/actions/programs-admin"
import { PublisherProgramsPanel } from "@/components/admin/publisher-programs"

export const dynamic = "force-dynamic"

const STATUS_CHIP: Record<string, string> = {
  active: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/15",
  pending: "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#9A5B00]/15",
  suspended: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/15",
  rejected: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/15",
}

const CONV: Record<string, { label: string; tone: string }> = {
  approved: { label: "Approved", tone: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" },
  pending: { label: "Pending", tone: "bg-[#FFC857]/[0.12] text-[#FFC857]" },
  rejected: { label: "Rejected", tone: "bg-white/[0.04] text-[#A3A1B5]" },
  chargeback: { label: "Reversed", tone: "bg-[#FF8A80]/[0.12] text-[#FF8A80]" },
}

const PAYOUT: Record<string, string> = {
  completed: "text-[#4BE3B0]",
  rejected: "text-[#FF8A80]",
  pending: "text-[#FFC857]",
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(a / b >= 0.1 ? 1 : 2)}%` : "—")

export default async function PublisherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const affiliateId = /^\d+$/.test(id) ? Number(id) : NaN
  const [data, risk, me] = await Promise.all([getPublisherAdmin(affiliateId), getPublisherRisk(affiliateId).catch(() => null), getAdminIdentity()])

  if (!data) {
    return (
      <EmptyState
        icon={Users}
        title="Publisher not found"
        description="It may have been removed, or the link is wrong."
        action={
          <Button asChild>
            <Link href="/dashboard/affiliates">All publishers</Link>
          </Button>
        }
      />
    )
  }

  const { profile: p, last30: m, lifetime: life } = data
  const [extras, programs] = await Promise.all([
    p.userId ? getPublisherExtras(p.id, p.userId).catch(() => null) : Promise.resolve(null),
    getPublisherPrograms(p.id).catch((e) => {
      console.error("[publisher page] programs:", e)
      return null
    }),
  ])
  const team = me?.team ?? "support"
  const perms = {
    manage: can(team, "publishers.manage"),
    hold: can(team, "publishers.hold"),
    adjust: can(team, "balance.adjust"),
    impersonate: can(team, "publishers.impersonate"),
    message: true,
  }

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        breadcrumbs={[{ label: "Publishers", href: "/dashboard/affiliates" }, { label: p.name }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {p.name}
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium capitalize ring-1 ring-inset", STATUS_CHIP[p.status] ?? STATUS_CHIP.pending)}>
              <span className="h-2 w-2 rounded-full bg-current" />
              {p.status}
            </span>
          </span>
        }
        description={`${p.email} · Publisher #${p.visibleAffId ?? p.id} · joined ${day(p.createdAt)}`}
        actions={
          <>
            <PublisherActions id={p.id} userId={p.userId} status={p.status} />
            <PublisherOpsMenu
              trigger="button"
              perms={perms}
              pub={{ id: p.id, userId: p.userId ?? "", name: p.name, email: p.email, status: p.status, balance: data.balance?.stored.available, hold: extras?.hold, tags: extras?.tags }}
            />
          </>
        }
      >
        <HeroStats>
          <HeroStat label="Earned · 30 days" value={formatMoney(m.earnings)} tone="good" hint={`${formatMoney(life.earnings)} all time`} />
          <HeroStat label="Revenue they brought · 30 days" value={formatMoney(m.revenue)} hint={`Your margin ${formatMoney(m.margin)}`} />
          <HeroStat
            label="Approved conversions · 30 days"
            value={m.approved.toLocaleString("en-US")}
            hint={[m.pending ? `${m.pending} pending` : null, m.reversed ? `${m.reversed} reversed` : null].filter(Boolean).join(" · ") || "None pending"}
          />
          <HeroStat label="Clicks · 30 days" value={m.clicks.toLocaleString("en-US")} hint={`${pct(m.approved, m.clicks)} convert`} />
        </HeroStats>
      </PageHeader>

      {extras?.hold && (
        <div className="flex items-start gap-3 rounded-xl bg-[#FFC857]/[0.12] px-4 py-3 text-[13.5px] text-[#FFC857]">
          <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <b className="font-semibold">Payouts on hold.</b> {extras.holdReason || "No reason given."} Payout runs skip this publisher until someone releases the hold.
          </p>
        </div>
      )}

      <Panel icon={Wallet} title="Balance" description="What this publisher can withdraw, checked against their approved conversions and payouts.">
        <BalanceCheck id={p.id} initial={data.balance} paidOut={data.paidOut} open={data.openRequests} />
      </Panel>

      {extras && (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
          <Panel icon={CalendarClock} title="Next payout" description={extras.wallet ? `Created automatically on ${formatRunDate(extras.wallet.nextRun)}` : undefined}>
            {extras.wallet ? (
              <div className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <p className="text-[28px] font-semibold tabular-nums tracking-[-0.02em] text-[#ECEBF5]">{formatMoney(extras.wallet.estimate)}</p>
                  <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", extras.wallet.ready ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" : "bg-[#FFC857]/[0.12] text-[#FFC857]")}>
                    {extras.wallet.ready ? "Will be paid" : "Not yet"}
                  </span>
                </div>
                {!extras.wallet.ready && extras.wallet.reason && <p className="text-[13px] text-[#A3A1B5]">{extras.wallet.reason}</p>}
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-white/[0.08] pt-3 text-[13px]">
                  <div>
                    <dt className="text-[12px] text-[#8A889C]">Method</dt>
                    <dd className="font-medium text-[#ECEBF5]">{extras.wallet.method ?? "Not set"}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[12px] text-[#8A889C]">Sends to</dt>
                    <dd className="truncate font-mono text-[12.5px] text-[#ECEBF5]">{extras.wallet.destination ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#8A889C]">Still in hold period</dt>
                    <dd className="font-medium tabular-nums text-[#ECEBF5]">{formatMoney(extras.wallet.maturing)}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-[#8A889C]">Details changed</dt>
                    <dd className="font-medium text-[#ECEBF5]">{extras.wallet.methodChangedAt ? day(extras.wallet.methodChangedAt) : "—"}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <p className="text-[13.5px] text-[#A3A1B5]">No payout information.</p>
            )}
          </Panel>
          {programs && <PublisherProgramsPanel affiliateId={p.id} data={programs} />}
          <Panel icon={StickyNote} title="Notes & tags" description="Only admins see these.">
            <div className="space-y-3">
              {(extras.contacts.telegram || extras.contacts.whatsapp || extras.contacts.skype || extras.trafficSources.length > 0) && (
                <div className="space-y-2 rounded-xl bg-[#8B6CFF]/[0.1] p-3 text-[13px]">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {extras.contacts.telegram && (
                      <a href={`https://t.me/${extras.contacts.telegram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="font-medium text-[#B9A9FF] hover:underline">
                        Telegram {extras.contacts.telegram}
                      </a>
                    )}
                    {extras.contacts.whatsapp && (
                      <a href={`https://wa.me/${extras.contacts.whatsapp.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="font-medium text-[#B9A9FF] hover:underline">
                        WhatsApp {extras.contacts.whatsapp}
                      </a>
                    )}
                    {extras.contacts.skype && <span className="text-[#ECEBF5]">Skype {extras.contacts.skype}</span>}
                  </div>
                  {extras.trafficSources.length > 0 && (
                    <p className="text-[#A3A1B5]">
                      Traffic: <span className="text-[#ECEBF5]">{extras.trafficSources.map(trafficLabel).join(", ")}</span>
                    </p>
                  )}
                </div>
              )}
              {extras.tags.length > 0 ? <TagPills tags={extras.tags} /> : <p className="text-[12.5px] text-[#8A889C]">No tags. Add them from More → Tags.</p>}
              <AdminNoteEditor affiliateId={p.id} initial={extras.note} canEdit={perms.manage} />
            </div>
          </Panel>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel
          title="Latest conversions"
          action={
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/conversions?publisher=${p.id}`}>
                All conversions <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="px-0 pb-1"
        >
          {data.recent.length === 0 ? (
            <EmptyState icon={Gift} title="No conversions yet" className="py-8" />
          ) : (
            <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {data.recent.map((c) => {
                const st = CONV[c.status] ?? CONV.pending
                return (
                  <li key={c.id}>
                    <Link href={`/dashboard/conversions?open=${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-white/[0.025]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-[#ECEBF5]">{c.offer}</span>
                        <span className="block text-[12px] text-[#8A889C]">
                          #{c.id} · {day(c.createdAt)}
                        </span>
                      </span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", st.tone)}>{st.label}</span>
                      <span className="w-20 text-right text-[14px] font-semibold tabular-nums text-[#ECEBF5]">{formatMoney(c.payout)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-5">
          <Panel
            icon={ShieldAlert}
            title="Risk"
            description="From their own clicks over the last 30 days"
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/fraud">
                  Fraud & risk <ArrowRight />
                </Link>
              </Button>
            }
          >
            {!risk ? (
              <p className="text-[13.5px] text-[#A3A1B5]">Couldn&apos;t score this publisher right now.</p>
            ) : risk.risk.signals.length === 0 ? (
              <p className="rounded-lg bg-[#4BE3B0]/[0.12] px-3.5 py-3 text-[13.5px] text-[#4BE3B0]">
                {risk.metrics.clicks || risk.metrics.conversions ? "Nothing unusual." : "No traffic in the last 30 days."} Score {risk.risk.score}/100.
              </p>
            ) : (
              <div className="space-y-2">
                <p className={cn("text-[13.5px] font-semibold", risk.risk.level === "high" ? "text-[#FF8A80]" : risk.risk.level === "medium" ? "text-[#FFC857]" : "text-[#4BE3B0]")}>
                  {risk.risk.level === "low" ? "Low" : risk.risk.level === "medium" ? "Medium" : "High"} risk · {risk.risk.score}/100
                </p>
                {risk.risk.signals.slice(0, 4).map((s) => (
                  <div key={s.key} className="rounded-lg bg-white/[0.03] px-3 py-2">
                    <p className="text-[13px] font-medium text-[#ECEBF5]">{s.label}</p>
                    <p className="text-[12px] text-[#A3A1B5]">{s.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Top offers · 30 days" bodyClassName="px-0 pb-1">
            {data.topOffers.length === 0 ? (
              <p className="mx-5 mb-4 rounded-lg bg-white/[0.03] px-4 py-4 text-center text-[13px] text-[#A3A1B5]">No approved conversions in the last 30 days.</p>
            ) : (
              <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {data.topOffers.map((o) => (
                  <li key={o.offerId}>
                    <Link href={`/dashboard/offers/${o.offerId}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-white/[0.025]">
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#ECEBF5]">{o.name}</span>
                      <span className="text-[12px] text-[#A3A1B5]">{o.conversions} conv.</span>
                      <span className="w-20 text-right text-[13.5px] font-semibold tabular-nums">{formatMoney(o.earnings)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Panel title="Payouts" bodyClassName="px-0 pb-1">
          {data.payouts.length === 0 ? (
            <p className="mx-5 mb-4 rounded-lg bg-white/[0.03] px-4 py-4 text-center text-[13px] text-[#A3A1B5]">No payout requests yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {data.payouts.map((po) => (
                <li key={po.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium capitalize text-[#ECEBF5]">{po.method}</span>
                    <span className="block text-[12px] text-[#8A889C]">
                      Requested {day(po.createdAt)}
                      {po.processedAt ? ` · settled ${day(po.processedAt)}` : ""}
                    </span>
                  </span>
                  <span className={cn("text-[12.5px] font-medium capitalize", PAYOUT[po.status] ?? "text-[#A3A1B5]")}>{po.status === "completed" ? "Paid" : po.status}</span>
                  <span className="w-20 text-right text-[13.5px] font-semibold tabular-nums">{formatMoney(po.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="All time">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13.5px]">
            {[
              ["Approved conversions", life.approved.toLocaleString("en-US")],
              ["Clicks", life.clicks.toLocaleString("en-US")],
              ["Earned (approved)", formatMoney(life.earnings)],
              ["Revenue brought", formatMoney(life.revenue)],
              ["Your margin", formatMoney(life.margin)],
              ["Pending", `${life.pending} · ${formatMoney(life.pendingEarnings)}`],
              ["Reversed by AdBreak", `${life.reversed} · ${formatMoney(life.reversedEarnings)}`],
              ["Rejected", life.rejected.toLocaleString("en-US")],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-[#A3A1B5]">{k}</dt>
                <dd className="font-semibold tabular-nums text-[#ECEBF5]">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      {extras && extras.adjustments.length > 0 && (
        <Panel title="Balance adjustments" description="Manual credits and debits, with who made them." bodyClassName="px-0 pb-1">
          <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            {extras.adjustments.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-[13.5px]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[#ECEBF5]">{a.reason}</span>
                  <span className="block text-[12px] text-[#8A889C]">
                    {a.by ?? "Admin"} · {day(a.createdAt)}
                  </span>
                </span>
                <span className={cn("font-semibold tabular-nums", a.amount >= 0 ? "text-[#4BE3B0]" : "text-[#FF8A80]")}>
                  {a.amount >= 0 ? "+" : "−"}
                  {formatMoney(Math.abs(a.amount))}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Panel title="Details">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13.5px]">
            {[
              ["Company", p.company || "—"],
              ["Website", p.website || "—"],
              ["Country", p.country || "—"],
              ["Payout method", p.payoutMethod || "—"],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[12px] text-[#A3A1B5]">{k}</dt>
                <dd className="truncate font-medium capitalize text-[#ECEBF5]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-4">
            <LayoutGrid className="h-4 w-4 text-[#8A889C]" />
            {data.walls.length === 0 ? (
              <span className="text-[13px] text-[#A3A1B5]">No offerwalls</span>
            ) : (
              data.walls.map((w) => (
                <Link
                  key={w.id}
                  href={`/dashboard/offerwalls/${w.id}`}
                  className="rounded-full border border-white/[0.1] px-2.5 py-0.5 text-[12.5px] text-[#ECEBF5] hover:border-[#8B6CFF] hover:text-[#B9A9FF]"
                >
                  {w.name}
                  {!w.isActive && <span className="text-[#8A889C]"> · off</span>}
                </Link>
              ))
            )}
          </div>
        </Panel>

        <AdminAffiliatePostback affiliateId={p.id} currentUrl={p.postbackUrl} />
      </div>
    </div>
  )
}
