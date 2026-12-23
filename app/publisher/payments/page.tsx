import Link from "next/link"
import { redirect } from "next/navigation"
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  Hourglass,
  Landmark,
  PauseCircle,
  Receipt,
  ShieldCheck,
  Zap,
} from "lucide-react"
import { EmptyNote, Label, MetricStrip, Screen, ScreenHeader, SegmentedLinks, Surface, SurfaceHead } from "@/components/publisher/studio"
import { MethodCard } from "@/components/publisher/payout-method-editor"
import { LedgerTable } from "@/components/publisher/wallet/ledger-table"
import { PayoutRules, SavedMethods } from "@/components/publisher/wallet/payout-rules"
import { WithdrawButton, type WithdrawInfo } from "@/components/publisher/wallet/withdraw"
import { monthName, monthShort } from "@/components/publisher/wallet/format"
import { loadPublisherWallet, type PublisherWallet } from "@/lib/payouts/publisher"
import { loadBreakdown, loadLedger, type Breakdown, type LedgerPage } from "@/lib/payouts/ledger"
import { formatRunDate, todayInTz } from "@/lib/payouts/config"
import { invoicesForPublisher, periodLabel, type InvoiceRow } from "@/lib/invoices/core"
import { getRequestSession } from "@/lib/session"
import { getPublisherProfile } from "@/app/actions/publisher"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Wallet | OfferZoro Publisher",
  description: "Your next payout, withdrawals, every transaction, invoices and payout settings",
}

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const short = (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `$${Math.round(v)}`)
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

const PAYOUT_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  approved: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  processing: { label: "Being sent", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  completed: { label: "Paid", tone: "bg-[#3DDC97]/15 text-[#3DDC97]" },
  rejected: { label: "Returned", tone: "bg-[#FF8080]/15 text-[#FF8080]" },
  cancelled: { label: "Cancelled", tone: "bg-white/10 text-white/60" },
  failed: { label: "Failed", tone: "bg-[#FF8080]/15 text-[#FF8080]" },
}
const INVOICE_STATUS: Record<string, { label: string; tone: string }> = {
  issued: { label: "Open", tone: "bg-[#F6C454]/15 text-[#F6C454]" },
  paid: { label: "Paid", tone: "bg-[#3DDC97]/15 text-[#3DDC97]" },
}

type Tab = "overview" | "history" | "invoices" | "settings"
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "history", label: "History" },
  { key: "invoices", label: "Invoices" },
  { key: "settings", label: "Settings" },
]
const href = (t: Tab, extra = "") => `/publisher/payments${t === "overview" ? (extra ? `?${extra}` : "") : `?tab=${t}${extra ? `&${extra}` : ""}`}`

/** Keeps a bar's hover label inside the card at the chart's edges. */
const tipSide = (i: number, n: number) => (i < 2 ? "left-0" : i >= n - 2 ? "right-0" : "left-1/2 -translate-x-1/2")

function daysUntil(ymd: string) {
  const today = todayInTz()
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))
  const b = Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10))
  return Math.round((b - a) / 86400000)
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; status?: string; withdraw?: string }> }) {
  const [session, profile, sp] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null), searchParams])
  if (!session?.user) redirect("/sign-in")
  // "method" was this tab's earlier name; old links still land on it.
  const asked = sp.tab === "method" ? "settings" : sp.tab
  const tab: Tab = TABS.some((t) => t.key === asked) ? (asked as Tab) : "overview"
  const tabData = (affiliateId: number) =>
    Promise.all([
      invoicesForPublisher(affiliateId),
      tab === "overview" ? loadBreakdown(affiliateId) : null,
      tab === "history" ? loadLedger(affiliateId, { filter: sp.status ? "payouts" : "all", limit: 15 }) : null,
    ])
  // The layout has already looked the publisher up, so this tab's data starts
  // loading now, alongside the wallet, instead of after it.
  const early = profile ? tabData(profile.id) : null
  early?.catch(() => {})
  const w = await loadPublisherWallet(session.user.id)
  if (!w) redirect("/publisher")
  const [invoices, breakdown, ledger] = early && profile?.id === w.affiliateId ? await early : await tabData(w.affiliateId)

  const method = w.method ? (w.methods.find((m) => m.key === w.method!.key) ?? null) : null
  const withdraw: WithdrawInfo = {
    available: w.early.available,
    maturing: w.maturing,
    minimum: w.early.minimum,
    feePercent: w.early.feePercent,
    feeFixed: w.early.feeFixed,
    enabled: w.early.enabled,
    blocked: w.early.blocked,
    method: w.method && method ? { label: w.method.label, destination: w.method.destination, feeFixed: method.feeFixed, feePercent: method.feePercent } : null,
    nextRun: w.schedule.nextRun,
    holdDays: w.schedule.holdDays,
    emails: w.prefs.emails,
  }

  return (
    <Screen>
      <ScreenHeader
        note="Finance"
        title="Wallet"
        subtitle={`Approved earnings unlock after ${w.schedule.holdDays} days. Payout schedule · ${w.schedule.label}`}
        actions={
          <div className="-mx-1 max-w-[calc(100vw-2rem)] overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <SegmentedLinks items={TABS.map((t) => ({ href: href(t.key), label: t.label }))} active={href(tab)} />
          </div>
        }
      />

      {w.hold.on && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#F6C454]/25 bg-[#F6C454]/[0.08] p-4">
          <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F6C454]" />
          <div>
            <p className="text-[14.5px] font-semibold text-white">Your payouts are on hold</p>
            <p className="mt-0.5 text-[13.5px] text-white/60">{w.hold.reason ? `${w.hold.reason}. ` : ""}Your balance is safe. Message support and we&apos;ll sort it out.</p>
          </div>
        </div>
      )}

      {tab === "overview" && <Overview w={w} invoices={invoices} withdraw={withdraw} startWithdraw={sp.withdraw === "1"} breakdown={breakdown!} />}
      {tab === "history" && <History w={w} ledger={ledger!} paymentsOnly={Boolean(sp.status)} />}
      {tab === "invoices" && <Invoices invoices={invoices} holdDays={w.schedule.holdDays} />}
      {tab === "settings" && <Settings w={w} />}
    </Screen>
  )
}

/* ------------------------------------------------------------------ overview */

function Overview({
  w,
  invoices,
  withdraw,
  startWithdraw,
  breakdown,
}: {
  w: PublisherWallet
  invoices: InvoiceRow[]
  withdraw: WithdrawInfo
  startWithdraw: boolean
  breakdown: Breakdown
}) {
  const runIn = daysUntil(w.schedule.nextRun)
  const progress = w.minimum > 0 ? Math.min(100, Math.max(0, (w.estimate.amount / w.minimum) * 100)) : 100
  const automatic = w.prefs.autoPayout && w.schedule.autoCreate

  // The next two weeks of earnings leaving the hold.
  const soon = w.maturingSoon.slice(0, 14)
  const soonMax = Math.max(...soon.map((s) => s.amount), 1)
  const openInvoices = invoices.filter((i) => i.status === "issued")
  const latestInvoice = invoices[0]
  const lastPaid = w.payouts.find((x) => x.status === "completed")

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[1.16fr_1fr]">
        <section aria-labelledby="wallet-ready" className="flex min-w-0 flex-col rounded-[14px] border border-white/[0.09] bg-[#0C0C12] p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="wallet-ready" className="text-[13px] font-medium text-[#A3A1B5]">Ready to withdraw</h2>
            <span className="text-[12.5px] font-medium text-[#4BE3B0]">Unlocked, USD</span>
          </div>
          <p className="mt-2 text-[clamp(2.25rem,4vw,3rem)] font-semibold leading-none tracking-[-0.03em] tabular-nums text-white [overflow-wrap:anywhere]">{money(w.estimate.amount)}</p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-[12.5px] tabular-nums">
            <div className="min-w-0 rounded-[10px] bg-white/[0.04] px-2.5 py-2">
              <dt className="truncate text-[#A3A1B5]">Balance</dt>
              <dd className="mt-1 truncate text-[15px] font-semibold text-white">{money(w.balance)}</dd>
            </div>
            <div className="min-w-0 rounded-[10px] bg-white/[0.04] px-2.5 py-2">
              <dt className="truncate text-[#A3A1B5]">Unlocking</dt>
              <dd className="mt-1 truncate text-[15px] font-semibold text-white">{money(w.maturing)}</dd>
            </div>
            <div className="min-w-0 rounded-[10px] bg-white/[0.04] px-2.5 py-2">
              <dt className="truncate text-[#A3A1B5]">In review</dt>
              <dd className="mt-1 truncate text-[15px] font-semibold text-[#FFC857]">{money(w.pendingApproval)}</dd>
            </div>
          </dl>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
            <WithdrawButton info={withdraw} startOpen={startWithdraw} className="h-11 px-5 text-[14.5px]" />
            <Link href={href("history")} className="inline-flex h-11 items-center gap-1.5 rounded-[10px] border border-white/[0.12] px-4 text-[14px] font-medium text-[#ECEBF5] hover:border-white/[0.22] hover:bg-white/[0.04]">
              Transactions <ArrowUpRight aria-hidden="true" size={15} />
            </Link>
            <Link href={href("invoices")} className="inline-flex h-11 items-center gap-1.5 rounded-[10px] border border-white/[0.12] px-4 text-[14px] font-medium text-[#ECEBF5] hover:border-white/[0.22] hover:bg-white/[0.04]">
              <FileText aria-hidden="true" size={15} /> Invoices{openInvoices.length ? ` (${openInvoices.length})` : ""}
            </Link>
          </div>
        </section>
        <Surface className="flex flex-col justify-between gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Next payout date</Label>
            <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#CBC0FF]">
              <CalendarClock size={15} /> {formatRunDate(w.schedule.nextRun)}, {runIn <= 0 ? "today" : runIn === 1 ? "tomorrow" : `in ${runIn} days`}
            </span>
          </div>
          <div>
            <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-oz-muted">
              <strong className="text-[28px] tracking-tight text-white tabular-nums">{money(w.estimate.net)}</strong>
              Estimated after {money(w.estimate.fee)} fee
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="oz-progress h-full rounded-full" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 flex flex-wrap justify-between gap-1 text-xs tabular-nums text-oz-muted">
              <span>{money(w.estimate.amount)} unlocked</span><span>{money(w.minimum)} minimum</span>
            </p>
          </div>
          {w.estimate.ready && automatic ? (
            <p className="flex items-center gap-2 text-sm text-[#4BE3B0]"><CheckCircle2 size={16} /> Ready for automatic payout</p>
          ) : (
            <p className="flex items-start gap-2 text-sm text-oz-body"><Clock3 className="mt-0.5 shrink-0 text-[#F6C454]" size={16} /> {w.estimate.reason || "Automatic payouts are off."}</p>
          )}
          <Link href={href("settings")} className="flex items-center gap-2 border-t border-white/10 pt-3 text-sm font-semibold text-[#CBC0FF] hover:text-white">
            <Landmark size={16} /><span className="min-w-0 flex-1 truncate">{w.method ? `${w.method.label} · ${w.method.destination}` : "Add payout method"}</span> <ArrowUpRight size={16} />
          </Link>
        </Surface>
      </div>
      <MetricStrip items={[
        { label: "Pending approval", value: money(w.pendingApproval), note: "Awaiting advertiser review" },
        { label: "On hold", value: money(w.maturing), note: `Approved · ${w.schedule.holdDays}-day hold`, tone: "warn" },
        { label: "In transit", value: money(w.inPayout), note: "Payouts in progress", tone: "brand" },
        { label: "Paid out", value: money(w.paidOut), note: "All completed payouts", tone: "good" },
      ]} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Surface className="p-5 sm:p-6">
          <SurfaceHead label="Upcoming unlocks" title={soon.length ? `${money(w.maturing)} on hold · upcoming dates` : "No upcoming unlocks"} />
          {soon.length ? (
            <div className="mt-5 flex h-[150px] items-end gap-1.5" role="list" aria-label="Earnings becoming payable by day">
              {soon.map((s, i) => {
                const d = new Date(`${s.date}T00:00:00Z`)
                return (
                  <div key={s.date} role="listitem" tabIndex={0} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" aria-label={`${formatRunDate(s.date)}: ${money(s.amount)}`}>
                    <span className={cn("pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-white/10 bg-[#13131B] px-2 py-1 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100", tipSide(i, soon.length))}>
                      {formatRunDate(s.date)} · {money(s.amount)}
                    </span>
                    <span className="block rounded-t-[4px] bg-[#FFC857]/75 transition-colors group-hover:bg-[#FFC857]" style={{ height: `${Math.max(4, (s.amount / soonMax) * 118)}px` }} />
                    <span className="mt-1.5 block truncate text-center text-[10.5px] text-white/40">{d.getUTCDate()}</span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="mt-4 text-[13.5px] text-white/50">New approved earnings wait {w.schedule.holdDays} days so advertisers can confirm them, then join your next payout.</p>
          )}
        </Surface>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-1">
          <Surface className="p-5">
            <SurfaceHead label="Latest invoice" action={invoices.length > 0 ? <Link href={href("invoices")} className="text-[13px] font-medium text-[#B9A9FF] hover:text-white">All</Link> : undefined} />
            {latestInvoice ? (
              <Link href={`/invoice/${latestInvoice.id}`} className="mt-3 flex items-center gap-3 rounded-xl p-1 -m-1 hover:bg-white/[0.03]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#B9A9FF]">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-white">{periodLabel(latestInvoice.periodStart, latestInvoice.periodEnd)}</span>
                  <span className="block truncate text-[12px] text-white/45">{latestInvoice.number}</span>
                </span>
                <span className="text-right">
                  <span className="block font-display text-[15.5px] font-semibold tabular-nums text-white">{money(latestInvoice.total)}</span>
                  <span className={cn("mt-0.5 inline-block rounded-full px-2 py-px text-[11px] font-medium", INVOICE_STATUS[latestInvoice.status]?.tone)}>{INVOICE_STATUS[latestInvoice.status]?.label}</span>
                </span>
              </Link>
            ) : (
              <p className="mt-3 text-[13.5px] text-white/50">Invoices for each month appear here once OfferZoro issues them.</p>
            )}
          </Surface>
          <Surface className="p-5">
            <SurfaceHead label="Last payment" action={w.payouts.length > 0 ? <Link href={href("history")} className="text-[13px] font-medium text-[#B9A9FF] hover:text-white">History</Link> : undefined} />
            {lastPaid ? (
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3DDC97]/12 text-[#3DDC97]">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-white">{day(lastPaid.processedAt ?? lastPaid.createdAt)}</span>
                  <span className="block truncate text-[12px] text-white/45">
                    {[lastPaid.method, lastPaid.destination].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ")}
                  </span>
                </span>
                <Link href={`/receipt/payout/${lastPaid.id}`} target="_blank" className="text-right">
                  <span className="block font-display text-[15.5px] font-semibold tabular-nums text-white">{money(lastPaid.net)}</span>
                  <span className="text-[11.5px] font-medium text-[#B9A9FF]">Receipt</span>
                </Link>
              </div>
            ) : (
              <p className="mt-3 text-[13.5px] text-white/50">Your first payout goes out on a payout day once you reach {money(w.minimum)}.</p>
            )}
          </Surface>
        </div>
      </div>

      <Earnings b={breakdown} />
    </>
  )
}

/** This month by source (one colour, largest first), and earned per month. */
function Earnings({ b }: { b: Breakdown }) {
  const name = monthName(b.month)
  const first = b.months.findIndex((m) => m.amount > 0)
  const months = b.months.slice(Math.min(first < 0 ? b.months.length : first, b.months.length - 3))
  const top = Math.max(...months.map((m) => m.amount), 1)
  const count = (key: string, n: number) =>
    key === "bonus" ? `On ${n.toLocaleString("en-US")} conversion${n === 1 ? "" : "s"}` : key === "offerwall" || key === "link" || key === "smart" ? `${n.toLocaleString("en-US")} conversion${n === 1 ? "" : "s"}` : null
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Surface className="p-5 sm:p-6">
        <SurfaceHead label="Where your money came from" title={`${money(b.total)} earned in ${name} so far`} />
        {b.reversed > 0 && <p className="mt-1 text-[12.5px] text-white/45">{money(b.reversed)} was reversed or taken off this month.</p>}
        {b.sources.length ? (
          <ul className="mt-5 space-y-4">
            {b.sources.map((s) => {
              const share = b.total > 0 ? (s.amount / b.total) * 100 : 0
              const c = count(s.key, s.count)
              return (
                <li key={s.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-[14px] font-medium text-white">
                      {s.label} <span className="ml-1 text-[12.5px] font-normal tabular-nums text-white/40">{share > 0 && share < 1 ? "<1" : Math.round(share)}%</span>
                    </p>
                    <p className="shrink-0 font-display text-[15.5px] font-semibold tabular-nums text-white">{money(s.amount)}</p>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div className="h-full rounded-full bg-[#8B6CFF]" style={{ width: `${Math.max(share, 1)}%` }} />
                  </div>
                  {c && <p className="mt-1 text-[12px] text-white/40">{c}</p>}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-4 text-[13.5px] text-white/50">Nothing yet this month. Earnings show here as advertisers approve them.</p>
        )}
      </Surface>

      <Surface className="p-5 sm:p-6">
        <SurfaceHead label="Earned per month" title={`${name} so far and the months before`} />
        <div className="mt-6 flex h-[170px] items-end gap-2 sm:gap-3" role="list" aria-label="Earned per month">
          {months.map((m, i) => {
            const current = m.month === b.month
            return (
              <div key={m.month} role="listitem" aria-label={`${monthName(m.month)}${current ? " so far" : ""}: ${money(m.amount)}`} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                {m.amount > 0 && <span className="mb-1 hidden truncate text-center text-[10.5px] tabular-nums text-white/50 sm:block">{short(m.amount)}</span>}
                <span className={cn("pointer-events-none absolute top-0 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-white/10 bg-[#13131B] px-2 py-1 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100", tipSide(i, months.length))}>
                  {monthName(m.month)}
                  {current ? " so far" : ""}: {money(m.amount)}
                </span>
                <span
                  className={cn(
                    "mx-auto block w-full max-w-[64px] rounded-t-[4px] transition-colors",
                    m.amount <= 0 ? "bg-white/[0.06]" : current ? "bg-[#A090FF] group-hover:bg-[#B9A8FF]" : "bg-[#7C5CFF]/45 group-hover:bg-[#7C5CFF]/70",
                  )}
                  style={{ height: `${m.amount > 0 ? Math.max(4, (m.amount / top) * 128) : 2}px` }}
                />
                <span className="mt-1.5 block truncate text-center text-[10.5px] text-white/40">
                  {monthShort(m.month)}
                  {current ? " so far" : ""}
                </span>
              </div>
            )
          })}
        </div>
      </Surface>
    </div>
  )
}

/* ------------------------------------------------------------------- history */

function History({ w, ledger, paymentsOnly }: { w: PublisherWallet; ledger: LedgerPage; paymentsOnly: boolean }) {
  const paid = w.payouts.filter((p) => p.status === "completed")
  const year = new Date().getUTCFullYear()
  const thisYear = paid.filter((p) => new Date(p.processedAt ?? p.createdAt).getUTCFullYear() === year).reduce((t, p) => t + p.net, 0)
  const fees = paid.reduce((t, p) => t + p.fee, 0)

  // Paid per month, last 12 months.
  const months: { key: string; label: string; value: number }[] = []
  const now = new Date()
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }), value: 0 })
  }
  for (const p of paid) {
    const k = (p.processedAt ?? p.createdAt).slice(0, 7)
    const m = months.find((x) => x.key === k)
    if (m) m.value += p.net
  }
  const top = Math.max(...months.map((m) => m.value), 1)

  return (
    <>
      <MetricStrip
        items={[
          { label: "Paid out", value: money(w.paidOut), tone: "good", note: `${paid.length} payment${paid.length === 1 ? "" : "s"}` },
          { label: `Paid in ${year}`, value: money(thisYear), note: "After fees" },
          { label: "Being sent", value: money(w.inPayout), note: w.inPayout > 0 ? "Arriving soon" : "Nothing right now" },
          { label: "Fees", value: money(fees), note: fees > 0 ? "Payment rails and early withdrawals" : "None so far" },
        ]}
      />

      <Surface className="p-5 sm:p-6">
        <SurfaceHead label="Paid per month" title="The last 12 months" />
        <div className="mt-6 flex h-[170px] items-end gap-2" role="list" aria-label="Amount paid per month">
          {months.map((m, i) => (
            <div key={m.key} role="listitem" aria-label={`${m.label}: ${money(m.value)}`} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              {m.value > 0 && <span className="mb-1 hidden truncate text-center text-[10.5px] tabular-nums text-white/50 sm:block">{short(m.value)}</span>}
              <span className={cn("pointer-events-none absolute top-0 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-white/10 bg-[#13131B] px-2 py-1 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100", tipSide(i, months.length))}>
                {m.label}: {money(m.value)}
              </span>
              <span
                className={cn("block rounded-t-[4px] transition-colors", m.value > 0 ? "bg-[#3DDC97]/75 group-hover:bg-[#3DDC97]" : "bg-white/[0.06]")}
                style={{ height: `${m.value > 0 ? Math.max(4, (m.value / top) * 128) : 2}px` }}
              />
              <span className="mt-1.5 block truncate text-center text-[10.5px] text-white/40">{m.label}</span>
            </div>
          ))}
        </div>
      </Surface>

      <LedgerTable initial={ledger} initialFilter={paymentsOnly ? "payouts" : "all"} today={todayInTz()} />
    </>
  )
}

/* ------------------------------------------------------------------ invoices */

function Invoices({ invoices, holdDays }: { invoices: InvoiceRow[]; holdDays: number }) {
  const open = invoices.filter((i) => i.status === "issued")
  const paid = invoices.filter((i) => i.status === "paid")
  return (
    <>
      <MetricStrip
        items={[
          { label: "Open", value: money(open.reduce((t, i) => t + i.total, 0)), tone: open.length ? "warn" : undefined, note: `${open.length} invoice${open.length === 1 ? "" : "s"}, paid with your payouts` },
          { label: "Paid", value: money(paid.reduce((t, i) => t + i.total, 0)), tone: "good", note: `${paid.length} invoice${paid.length === 1 ? "" : "s"}` },
          { label: "Conversions invoiced", value: invoices.reduce((t, i) => t + i.conversions, 0).toLocaleString("en-US"), note: "Approved only" },
        ]}
      />
      <Surface className="overflow-hidden">
        <div className="px-5 pt-5 sm:px-6">
          <SurfaceHead label="Invoices" title="Your statements from OfferZoro" />
          <p className="mt-1.5 max-w-[620px] text-[13.5px] text-white/50">
            Each invoice lists what you earned for a month (or for one offer). Open invoices are paid automatically with your next payout once the earnings are {holdDays} days old.
          </p>
        </div>
        {invoices.length === 0 ? (
          <EmptyNote icon={FileText} title="No invoices yet" text="Invoices appear here when OfferZoro issues them, usually at the start of the month. You'll get a notification and an email." />
        ) : (
          <ul className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {invoices.map((i) => {
              const st = INVOICE_STATUS[i.status] ?? INVOICE_STATUS.issued
              return (
                <li key={i.id}>
                  <Link href={`/invoice/${i.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-white/[0.025] sm:px-6">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#B9A9FF]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block text-[14px] font-medium text-white">
                        {periodLabel(i.periodStart, i.periodEnd)} <span className="font-normal text-white/45">· {i.offerName ?? "All offers"}</span>
                      </span>
                      <span className="block text-[12.5px] text-white/45">
                        {i.number} · {i.conversions.toLocaleString("en-US")} conversions
                        {i.status === "paid" && i.paidAt ? ` · paid ${day(i.paidAt)}` : ""}
                      </span>
                    </span>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-medium", st.tone)}>{st.label}</span>
                    <span className="w-28 text-right font-display text-[16px] font-semibold tabular-nums text-white">{money(i.total)}</span>
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#B9A9FF]">
                      View <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Surface>
    </>
  )
}

/* -------------------------------------------------------------------- method */

function Settings({ w }: { w: PublisherWallet }) {
  const method = w.method ? (w.methods.find((m) => m.key === w.method!.key) ?? null) : null
  const floor = method ? method.minimum : w.methods.length ? Math.min(...w.methods.map((m) => m.minimum)) : w.minimum
  const fee = [w.early.feePercent > 0 ? `${w.early.feePercent}%` : "", w.early.feeFixed > 0 ? money(w.early.feeFixed) : ""].filter(Boolean).join(" + ")
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Surface id="payout-method" className="scroll-mt-24 p-5 sm:p-6">
          <SurfaceHead label="Payout method" title={w.method ? "Where we send your money" : "Add where we should send your money"} className="mb-5" />
          <MethodCard methods={w.methods} current={w.method} />
          <p className="mt-5 flex items-start gap-2.5 text-[13px] text-white/50">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" /> For your safety, changing payout details needs a code from your email, and new details wait 24 hours before money is sent to them.
          </p>
        </Surface>
        <SavedMethods methods={w.savedMethods} waiting={Boolean(w.method?.waiting)} />
      </div>

      <div className="space-y-5">
        <PayoutRules
          autoPayout={w.prefs.autoPayout}
          minimum={w.prefs.minimum}
          floor={floor}
          floorNote={`${money(floor).replace(".00", "")} lowest${method ? ` for ${method.label}` : ""}`}
          schedule={w.schedule.label}
          emails={w.prefs.emails}
        />
        <Surface className="overflow-hidden">
          <div className="px-5 pt-5 sm:px-6">
            <SurfaceHead label="Methods and fees" />
          </div>
          <ul className="mt-3 divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {w.methods.map((m) => (
              <li key={m.key} className={cn("flex items-start gap-3 px-5 py-3.5 sm:px-6", w.method?.key === m.key && "bg-[#7C5CFF]/[0.07]")}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-white/70">
                  <Landmark className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[14px] font-medium text-white">
                    {m.label}
                    {w.method?.key === m.key && <span className="rounded-full bg-[#7C5CFF]/20 px-2 py-px text-[11px] font-semibold text-[#B9A9FF]">Yours</span>}
                  </span>
                  <span className="block text-[12.5px] text-white/45">{m.blurb}</span>
                </span>
                <span className="shrink-0 text-right text-[12.5px]">
                  <span className="block font-medium text-white">Min ${m.minimum}</span>
                  <span className="block text-white/45">{m.feeFixed > 0 || m.feePercent > 0 ? [m.feePercent > 0 ? `${m.feePercent}%` : "", m.feeFixed > 0 ? `$${m.feeFixed}` : ""].filter(Boolean).join(" + ") + " fee" : "No fee"}</span>
                </span>
              </li>
            ))}
          </ul>
        </Surface>

        <Surface className="p-5 sm:p-6">
          <SurfaceHead label="How payouts work" title={w.schedule.label} />
          <ul className="mt-4 space-y-3 text-[13.5px] text-white/65">
            <li className="flex gap-3">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#B9A9FF]" /> Payouts are created automatically on each payout day (India time) and usually arrive within 1–3 business days.
            </li>
            <li className="flex gap-3">
              <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-[#B9A9FF]" /> Earnings join a payout once their conversion is {w.schedule.holdDays} days old, so advertisers can confirm them.
            </li>
            {w.early.enabled && (
              <li className="flex gap-3">
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#B9A9FF]" /> Need it sooner? Withdraw now sends unlocked money before the payout day{fee ? ` for a ${fee} early fee` : ""}.
              </li>
            )}
            <li className="flex gap-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#B9A9FF]" /> You get an invoice for each month and an email when each payment is sent, with a receipt.
            </li>
          </ul>
        </Surface>
      </div>
    </div>
  )
}
