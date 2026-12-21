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
  Wallet,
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
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Payments | OfferZoro Publisher",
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
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")
  const w = await loadPublisherWallet(session.user.id)
  if (!w) redirect("/publisher")
  const sp = await searchParams
  // "method" was this tab's earlier name; old links still land on it.
  const asked = sp.tab === "method" ? "settings" : sp.tab
  const tab: Tab = TABS.some((t) => t.key === asked) ? (asked as Tab) : "overview"
  const [invoices, breakdown, ledger] = await Promise.all([
    invoicesForPublisher(w.affiliateId),
    tab === "overview" ? loadBreakdown(w.affiliateId) : null,
    tab === "history" ? loadLedger(w.affiliateId, { filter: sp.status ? "payouts" : "all", limit: 15 }) : null,
  ])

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
        note="Payments"
        title="Your money"
        subtitle={`Paid automatically ${w.schedule.label.toLowerCase()}, for earnings older than ${w.schedule.holdDays} days. Need it sooner? Withdraw now.`}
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
  const p = w.schedule.nextRun
  const runDate = new Date(Date.UTC(+p.slice(0, 4), +p.slice(5, 7) - 1, +p.slice(8, 10)))
  const progress = w.minimum > 0 ? Math.min(100, (w.estimate.amount / w.minimum) * 100) : 100
  const amount = w.estimate.ready ? w.estimate.net : w.estimate.amount

  // Where every dollar is right now, in the order it moves.
  const stages = [
    { key: "review", label: "Waiting for approval", note: "Conversions the advertiser hasn't confirmed", value: w.pendingApproval, color: "#8A7FB8" },
    { key: "hold", label: `In the ${w.schedule.holdDays}-day hold`, note: "Approved, getting old enough to pay", value: w.maturing, color: "#F6C454" },
    { key: "ready", label: "Ready for the next payout", note: w.estimate.ready ? `Goes out ${formatRunDate(w.schedule.nextRun)}` : "Waiting for the minimum or your method", value: w.payable, color: "#7C5CFF" },
    { key: "sending", label: "Being sent", note: w.inPayout > 0 ? "Arrives in 1–3 business days" : "Nothing right now", value: w.inPayout, color: "#5AC8FA" },
    { key: "paid", label: "Paid to you", note: "All time", value: w.paidOut, color: "#3DDC97" },
  ]
  const biggest = Math.max(...stages.map((s) => s.value), 1)

  // The next two weeks of earnings leaving the hold.
  const soon = w.maturingSoon.slice(0, 14)
  const soonMax = Math.max(...soon.map((s) => s.amount), 1)
  const openInvoices = invoices.filter((i) => i.status === "issued")
  const latestInvoice = invoices[0]
  const lastPaid = w.payouts.find((x) => x.status === "completed")

  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Surface className="overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.32),transparent)]" />
          <div className="relative flex flex-row items-start gap-4 p-5 sm:gap-6 sm:p-7">
            <div className="flex h-[108px] w-[78px] shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/30 text-center sm:h-[132px] sm:w-[104px]">
              <span className="bg-[#7C5CFF] py-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-white">
                {runDate.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}
              </span>
              <span className="flex flex-1 flex-col items-center justify-center py-3">
                <span className="font-display text-[32px] font-semibold leading-none tracking-[-0.04em] text-white sm:text-[40px]">{runDate.getUTCDate()}</span>
                <span className="mt-1.5 text-[12px] text-white/50">{runIn <= 0 ? "Today" : runIn === 1 ? "Tomorrow" : `In ${runIn} days`}</span>
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <Label>Next payout</Label>
              <p className="mt-2 truncate font-display text-[32px] font-semibold leading-none tracking-[-0.04em] text-white tabular-nums sm:text-[50px]">{money(amount)}</p>
              {w.estimate.ready ? (
                <p className="mt-3 flex items-start gap-2 text-[14px] text-[#3DDC97]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> On track: {w.method?.label} to {w.method?.destination}
                  {w.estimate.fee > 0 ? ` (${money(w.estimate.fee)} fee)` : ""}
                </p>
              ) : (
                <p className="mt-3 flex items-start gap-2 text-[14px] text-white/65">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#F6C454]" /> {w.estimate.reason}
                </p>
              )}
              <div className="mt-5">
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,#7C5CFF,#3DDC97)]" style={{ width: `${Math.max(progress, w.estimate.amount > 0 ? 4 : 0)}%` }} />
                </div>
                <p className="mt-1.5 flex justify-between text-[12.5px] text-white/45">
                  <span>{money(w.estimate.amount)} ready</span>
                  <span>{w.method?.label ?? "Payout"} minimum {money(w.minimum)}</span>
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <WithdrawButton info={withdraw} startOpen={startWithdraw} />
                <Link href={href("invoices")} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/12 px-4 text-[13.5px] font-medium text-white/80 hover:bg-white/[0.06]">
                  <FileText className="h-4 w-4" /> Invoices{openInvoices.length ? ` (${openInvoices.length} open)` : ""}
                </Link>
                <Link href={href("settings")} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/12 px-4 text-[13.5px] font-medium text-white/80 hover:bg-white/[0.06]">
                  <Wallet className="h-4 w-4" /> {w.method ? "Payout settings" : "Add a payout method"}
                </Link>
              </div>
            </div>
          </div>
          <dl className="relative grid grid-cols-2 border-t border-white/[0.07] sm:grid-cols-4">
            {[
              ["Balance", money(w.balance), "text-white"],
              [`In the ${w.schedule.holdDays}-day hold`, money(w.maturing), "text-white/70"],
              [w.estimate.fee > 0 ? `${w.method?.label ?? "Method"} fee` : "Fee", w.estimate.fee > 0 ? `− ${money(w.estimate.fee)}` : "None", "text-white/70"],
              ["You get", money(w.estimate.net), "text-[#C2B6FF]"],
            ].map(([k, v, tone], i) => (
              <div key={k} className={cn("min-w-0 px-5 py-4 sm:px-7", i % 2 === 1 && "border-l border-white/[0.07]", i >= 2 && "border-t border-white/[0.07] sm:border-t-0", i === 2 && "sm:border-l")}>
                <dt className="truncate text-[12px] text-white/45">{k}</dt>
                <dd className={cn("mt-1 truncate font-display text-[17px] font-semibold tabular-nums", tone)}>{v}</dd>
              </div>
            ))}
          </dl>
        </Surface>

        <Surface className="p-5 sm:p-6">
          <SurfaceHead label="Where your money is" title={`${money(w.balance + w.pendingApproval + w.inPayout)} on its way to you`} />
          <ol className="relative mt-5 space-y-4">
            <span aria-hidden="true" className="absolute bottom-2 left-[7px] top-2 w-px bg-white/10" />
            {stages.map((s) => (
              <li key={s.key} className="relative flex gap-3.5">
                <span className="relative z-10 mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] border-[#0D0E14]" style={{ background: s.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-[14px] font-medium text-white">{s.label}</p>
                    <p className="shrink-0 font-display text-[15.5px] font-semibold tabular-nums text-white">{money(s.value)}</p>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <div className="h-full rounded-full" style={{ width: `${s.value > 0 ? Math.max(3, (s.value / biggest) * 100) : 0}%`, background: s.color }} />
                  </div>
                  <p className="mt-1 text-[12px] text-white/40">{s.note}</p>
                </div>
              </li>
            ))}
          </ol>
        </Surface>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Surface className="p-5 sm:p-6">
          <SurfaceHead label="Leaving the hold" title={soon.length ? `${money(w.maturing)} over the next ${w.schedule.holdDays} days` : "Nothing in the hold right now"} />
          {soon.length ? (
            <div className="mt-5 flex h-[150px] items-end gap-1.5" role="list" aria-label="Earnings becoming payable by day">
              {soon.map((s, i) => {
                const d = new Date(`${s.date}T00:00:00Z`)
                return (
                  <div key={s.date} role="listitem" className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" aria-label={`${formatRunDate(s.date)}: ${money(s.amount)}`}>
                    <span className={cn("pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-white/10 bg-[#15161F] px-2 py-1 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100", tipSide(i, soon.length))}>
                      {formatRunDate(s.date)} · {money(s.amount)}
                    </span>
                    <span className="block rounded-t-[4px] bg-[#F6C454]/80 transition-colors group-hover:bg-[#F6C454]" style={{ height: `${Math.max(4, (s.amount / soonMax) * 118)}px` }} />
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
            <SurfaceHead label="Latest invoice" action={invoices.length > 0 ? <Link href={href("invoices")} className="text-[13px] font-medium text-[#C2B6FF] hover:text-white">All</Link> : undefined} />
            {latestInvoice ? (
              <Link href={`/invoice/${latestInvoice.id}`} className="mt-3 flex items-center gap-3 rounded-xl p-1 -m-1 hover:bg-white/[0.03]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#C2B6FF]">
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
            <SurfaceHead label="Last payment" action={w.payouts.length > 0 ? <Link href={href("history")} className="text-[13px] font-medium text-[#C2B6FF] hover:text-white">History</Link> : undefined} />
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
                  <span className="text-[11.5px] font-medium text-[#C2B6FF]">Receipt</span>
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
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,#7C5CFF,#A090FF)]" style={{ width: `${Math.max(share, 1)}%` }} />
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
                <span className={cn("pointer-events-none absolute top-0 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-white/10 bg-[#15161F] px-2 py-1 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100", tipSide(i, months.length))}>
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
              <span className={cn("pointer-events-none absolute top-0 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-white/10 bg-[#15161F] px-2 py-1 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100", tipSide(i, months.length))}>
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
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#C2B6FF]">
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
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#C2B6FF]">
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
                    {w.method?.key === m.key && <span className="rounded-full bg-[#7C5CFF]/20 px-2 py-px text-[11px] font-semibold text-[#C2B6FF]">Yours</span>}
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
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> Payouts are created automatically on each payout day (India time) and usually arrive within 1–3 business days.
            </li>
            <li className="flex gap-3">
              <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> Earnings join a payout once their conversion is {w.schedule.holdDays} days old, so advertisers can confirm them.
            </li>
            {w.early.enabled && (
              <li className="flex gap-3">
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> Need it sooner? Withdraw now sends unlocked money before the payout day{fee ? ` for a ${fee} early fee` : ""}.
              </li>
            )}
            <li className="flex gap-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> You get an invoice for each month and an email when each payment is sent, with a receipt.
            </li>
          </ul>
        </Surface>
      </div>
    </div>
  )
}
