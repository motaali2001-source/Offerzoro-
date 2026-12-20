import type { CSSProperties, ReactNode } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, CalendarClock, Check, ChevronRight, FileText, Hourglass, PauseCircle, Receipt, ShieldCheck } from "lucide-react"
import { EmptyNote, Screen, ScreenHeader, SegmentedLinks } from "@/components/publisher/studio"
import { MethodCard } from "@/components/publisher/payout-method-editor"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { loadPublisherWallet, type PublisherWallet, type WalletPayout } from "@/lib/payouts/publisher"
import { formatRunDate, todayInTz } from "@/lib/payouts/config"
import { invoicesForPublisher, periodLabel, type InvoiceRow } from "@/lib/invoices/core"
import { getRequestSession } from "@/lib/session"
import { cn } from "@/lib/utils"
import { CountUp, MetalLight } from "@/components/publisher/motion"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Wallet | OfferZoro Publisher",
  description: "Your next payout, the money on its way to you, invoices, payout method and payout history",
}

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const short = (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `$${Math.round(v)}`)
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const ymd = (s: string) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)))

const PAYOUT_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "Being sent", tone: "bg-oz-info/15 text-oz-info" },
  approved: { label: "Being sent", tone: "bg-oz-info/15 text-oz-info" },
  processing: { label: "Being sent", tone: "bg-oz-info/15 text-oz-info" },
  completed: { label: "Paid", tone: "bg-oz-good/15 text-oz-good" },
  rejected: { label: "Returned", tone: "bg-oz-bad/15 text-oz-bad" },
  cancelled: { label: "Cancelled", tone: "bg-oz-ink/10 text-oz-muted" },
  failed: { label: "Failed", tone: "bg-oz-bad/15 text-oz-bad" },
}
const INVOICE_STATUS: Record<string, { label: string; tone: string }> = {
  issued: { label: "Open", tone: "bg-pz/15 text-pz-soft" },
  paid: { label: "Paid", tone: "bg-oz-good/15 text-oz-good" },
}

type Tab = "overview" | "history" | "invoices" | "method"
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "history", label: "Payments" },
  { key: "invoices", label: "Invoices" },
  { key: "method", label: "Method" },
]
const href = (t: Tab, extra = "") => `/publisher/payments${t === "overview" ? (extra ? `?${extra}` : "") : `?tab=${t}${extra ? `&${extra}` : ""}`}`

/** Keeps a bar's hover label inside the card at the chart's edges. */
const tipSide = (i: number, n: number) => (i < 2 ? "left-0" : i >= n - 2 ? "right-0" : "left-1/2 -translate-x-1/2")

function daysUntil(s: string) {
  const today = todayInTz()
  return Math.round((ymd(s).getTime() - ymd(today).getTime()) / 86400000)
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; status?: string }> }) {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")
  const w = await loadPublisherWallet(session.user.id)
  if (!w) redirect("/publisher")
  const sp = await searchParams
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "overview"
  const invoices = await invoicesForPublisher(w.affiliateId)
  const settles = new Map<number, string[]>()
  for (const i of invoices) if (i.payoutId) settles.set(i.payoutId, [...(settles.get(i.payoutId) ?? []), i.number])

  return (
    <Screen>
      <ScreenHeader
        note="Wallet"
        title="Your money"
        subtitle={`Paid automatically ${w.schedule.label.toLowerCase()}, for earnings older than ${w.schedule.holdDays} days. Nothing to request.`}
        actions={
          <div className="-mx-1 max-w-[calc(100vw-2rem)] overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <SegmentedLinks items={TABS.map((t) => ({ href: href(t.key), label: t.label }))} active={href(tab)} />
          </div>
        }
      />

      {w.hold.on && (
        <div className="flex items-start gap-3 rounded-2xl border border-oz-warn/25 bg-oz-warn/[0.08] p-4">
          <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-oz-warn" />
          <div>
            <p className="text-[15.5px] font-semibold text-oz-ink">Your payouts are on hold</p>
            <p className="mt-0.5 text-[14.5px] text-oz-muted">{w.hold.reason ? `${w.hold.reason}. ` : ""}Your balance is safe. Message support and we&apos;ll sort it out.</p>
          </div>
        </div>
      )}

      {tab === "overview" && <Overview w={w} invoices={invoices} />}
      {tab === "history" && <History w={w} status={sp.status} settles={settles} />}
      {tab === "invoices" && <Invoices invoices={invoices} holdDays={w.schedule.holdDays} />}
      {tab === "method" && <Method w={w} />}
    </Screen>
  )
}

/* ------------------------------------------------------------------- pieces */

function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("pz-card rounded-[24px]", className)}>{children}</section>
}

function Heading({ title, aside, className }: { title: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1", className)}>
      <h2 className="font-display text-[38px] leading-none text-oz-ink sm:text-[46px]">{title}</h2>
      {aside}
    </div>
  )
}

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-semibold", tone)}>{children}</span>
}

/** A torn-off calendar date: short month over the day number. */
function DateTile({ date, className }: { date: Date; className?: string }) {
  return (
    <span className={cn("flex w-[52px] shrink-0 flex-col overflow-hidden rounded-[12px] bg-oz-raised text-center ring-1 ring-inset ring-oz-ink/[0.06]", className)}>
      <span className="bg-pz py-0.5 text-[12px] font-bold text-[#120F0A]">{date.toLocaleDateString("en-US", { month: "short" })}</span>
      <span className="num py-1 text-[22px] font-semibold leading-[1.1] text-oz-ink">{date.getDate()}</span>
    </span>
  )
}

/* ------------------------------------------------------------------ overview */

function Overview({ w, invoices }: { w: PublisherWallet; invoices: InvoiceRow[] }) {
  return (
    <>
      <Cheque w={w} openInvoices={invoices.filter((i) => i.status === "issued").length} />
      <OnItsWay w={w} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Unlocking w={w} />
        <PaidToYou w={w} invoices={invoices} />
      </div>
    </>
  )
}

/** The next payout, printed as a cheque with a tear-off stub for the date. */
function Cheque({ w, openInvoices }: { w: PublisherWallet; openInvoices: number }) {
  const run = ymd(w.schedule.nextRun)
  const runIn = daysUntil(w.schedule.nextRun)
  const when = runIn <= 0 ? "Today" : runIn === 1 ? "Tomorrow" : `In ${runIn} days`
  const ready = w.estimate.ready
  const amount = ready ? w.estimate.net : w.estimate.amount
  const progress = w.minimum > 0 ? Math.min(100, (w.estimate.amount / w.minimum) * 100) : 100
  const longDate = run.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
  const cents = Math.round(amount * 100).toString().padStart(9, "0")
  const micr = `${String(w.affiliateId).padStart(6, "0")}  ${w.schedule.nextRun.replaceAll("-", "")}  ${cents}`

  return (
    <section aria-label="Your next payout" className="z-cheque z-metal pz-dark grid grid-cols-1 rounded-[26px] text-oz-ink sm:grid-cols-[minmax(0,1fr)_236px]">
      <MetalLight />
      <div className="relative min-w-0 px-5 pb-6 pt-5 sm:px-9 sm:pb-7 sm:pt-7">
        <div className="flex items-start justify-between gap-4">
          <p className="flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold">
            <OfferZoroLogo className="h-[18px] w-[20px] text-pz-text" /> OfferZoro payout
          </p>
          <p className="whitespace-nowrap text-right text-[14px] text-oz-muted">
            <span className="sm:hidden">{run.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</span>
            <span className="hidden sm:inline">{longDate}</span>
          </p>
        </div>

        <p className="mt-6 text-[14px] text-oz-muted">Pay to</p>
        <p className="mt-0.5 truncate border-b border-dashed border-oz-ink/20 pb-1.5 text-[19px] font-semibold sm:text-[22px]">{w.name || w.email}</p>

        <p className="mt-5 font-display text-[76px] leading-[0.9] tabular-nums text-pz-soft sm:text-[120px]"><CountUp>{money(amount)}</CountUp></p>

        <p className="mt-4 text-[16px]">
          {w.method ? (
            <>
              By {w.method.label} to <span className="font-semibold">{w.method.destination}</span>
              {w.estimate.fee > 0 ? <span className="text-oz-muted">, after a {money(w.estimate.fee)} fee</span> : <span className="text-oz-muted">, no fee</span>}
            </>
          ) : (
            "No payout method yet"
          )}
        </p>

        {ready ? (
          <p className="mt-2 flex items-center gap-1.5 text-[15px] font-semibold text-oz-good">
            <Check className="h-4 w-4" strokeWidth={3} /> Minimum of {money(w.minimum)} reached. It goes out by itself.
          </p>
        ) : (
          <div className="mt-3 max-w-[460px]">
            <div className="h-[7px] overflow-hidden rounded-full bg-oz-ink/10">
              <div className="pz-grow h-full rounded-full bg-[linear-gradient(90deg,#B99766,#F3E6C8)] shadow-[0_0_14px_rgba(243,230,200,0.45)]" style={{ width: `${Math.max(progress, w.estimate.amount > 0 ? 3 : 0)}%` }} />
            </div>
            <p className="mt-1.5 text-[14.5px] text-oz-muted">{w.estimate.reason ?? `${money(w.estimate.amount)} of the ${money(w.minimum)} minimum`}</p>
          </div>
        )}

        <p aria-hidden="true" className="mt-6 hidden font-mono text-[12.5px] tracking-[0.22em] text-oz-ghost sm:block">
          {micr}
        </p>
      </div>

      <div className="relative flex h-[128px] items-center justify-between gap-4 border-t-2 border-dashed border-pz/30 bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.35))] px-5 sm:h-auto sm:flex-col sm:items-start sm:justify-between sm:border-l-2 sm:border-t-0 sm:px-6 sm:py-7">
        <div className="flex min-w-0 items-end gap-3 sm:block">
          <p className="hidden text-[14px] text-oz-muted sm:block">Payout day</p>
          <p className="font-display text-[64px] leading-[0.85] text-pz-soft sm:mt-2 sm:text-[104px]">{run.getUTCDate()}</p>
          <div className="pb-1 sm:pb-0">
            <p className="whitespace-nowrap text-[16px] font-semibold sm:mt-2">{run.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })}</p>
            <p className="whitespace-nowrap text-[14.5px] text-oz-muted">
              <span className="hidden sm:inline">{run.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })}, {when.toLowerCase()}</span>
              <span className="sm:hidden">{when}</span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:w-full">
          <Link
            href={href(w.method ? "invoices" : "method")}
            className="z-champ inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold sm:h-10 sm:text-[14.5px]"
          >
            {w.method ? (
              <>
                <FileText className="h-4 w-4" /> Invoices{openInvoices ? ` (${openInvoices} open)` : ""}
              </>
            ) : (
              "Add a payout method"
            )}
          </Link>
          {w.method && (
            <Link href={href("method")} className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full px-4 text-[14px] font-medium text-oz-body ring-1 ring-inset ring-oz-ink/15 transition-colors hover:bg-oz-ink/[0.06] hover:text-oz-ink sm:h-10 sm:text-[14.5px]">
              Change method
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}

/** Every dollar not yet paid, in the order it moves towards you. */
function OnItsWay({ w }: { w: PublisherWallet }) {
  const stages = [
    { key: "review", label: "Waiting for approval", note: "The advertiser is confirming these", value: w.pendingApproval, color: "#6B665D" },
    { key: "hold", label: `In the ${w.schedule.holdDays}-day hold`, note: "Approved, unlocking day by day", value: w.maturing, color: "#A88A5A" },
    {
      key: "ready",
      label: `Ready for ${formatRunDate(w.schedule.nextRun).replace(/,? \d{4}$/, "")}`,
      note: w.estimate.ready ? "Goes out with your next payout" : "Waiting for the minimum or your method",
      value: w.payable,
      color: "#F3E6C8",
    },
    { key: "sending", label: "Being sent", note: w.inPayout > 0 ? "Arrives in 1 to 3 business days" : "Nothing right now", value: w.inPayout, color: "#8FB7D9" },
  ]
  const total = stages.reduce((t, s) => t + s.value, 0)
  const shown = stages.filter((s) => s.value > 0)

  return (
    <Panel className="p-5 sm:p-7">
      <Heading
        title="On its way to you"
        aside={
          <p className="num text-[28px] font-semibold leading-none text-oz-ink sm:text-[32px]">
            {money(total)}
          </p>
        }
      />
      <div className="mt-5 flex h-3 gap-[2px] overflow-hidden rounded-full bg-oz-ink/[0.05]" role="img" aria-label={stages.map((s) => `${s.label}: ${money(s.value)}`).join(", ")}>
        {shown.map((s) => (
          <span key={s.key} className="pz-grow h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${Math.max(1.5, (s.value / Math.max(total, 1)) * 100)}%`, background: s.color }} />
        ))}
      </div>
      <ol className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
        {stages.map((s, i) => (
          <li key={s.key} className={cn("relative flex gap-3 lg:px-6 lg:first:pl-0", i > 0 && "lg:border-l lg:border-oz-ink/[0.07]")}>
            <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-oz-body">{s.label}</p>
              <p className={cn("mt-1 font-display text-[44px] leading-none tabular-nums", s.value > 0 ? "text-oz-ink" : "text-oz-faint")}><CountUp>{money(s.value)}</CountUp></p>
              <p className="mt-1.5 text-[13.5px] text-oz-faint">{s.note}</p>
            </div>
            {i < stages.length - 1 && <ChevronRight aria-hidden="true" className="absolute -right-2 top-8 z-10 hidden h-4 w-4 rounded-full bg-oz-surface text-oz-faint lg:block" />}
          </li>
        ))}
      </ol>
    </Panel>
  )
}

/** Earnings leaving the hold, one tear-off day at a time. */
function Unlocking({ w }: { w: PublisherWallet }) {
  const soon = w.maturingSoon.slice(0, 14)
  const top = Math.max(...soon.map((s) => s.amount), 1)
  return (
    <Panel className="p-5 sm:p-6">
      <Heading title="Unlocking soon" />
      <p className="mt-2 text-[14.5px] text-oz-muted">
        {soon.length
          ? `${money(w.maturing)} leaves the ${w.schedule.holdDays}-day hold on these days and joins your next payout.`
          : `New approved earnings wait ${w.schedule.holdDays} days so advertisers can confirm them, then join your next payout.`}
      </p>
      {soon.length > 0 && (
        <ol className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]" aria-label="Earnings unlocking by day">
          {soon.map((s) => {
            const d = ymd(s.date)
            return (
              <li key={s.date} className="flex min-w-0 flex-col overflow-hidden rounded-[14px] bg-oz-raised ring-1 ring-inset ring-oz-ink/[0.05]" aria-label={`${formatRunDate(s.date)}: ${money(s.amount)}`}>
                <span className="px-3 pt-2.5 text-[13px] text-oz-muted">{d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</span>
                <span className="px-3 font-display text-[38px] leading-[0.95] text-oz-ink">{d.getUTCDate()}</span>
                <span className="px-3 text-[13px] text-oz-faint">{d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>
                <span className="num mt-auto truncate px-3 pb-2.5 pt-4 text-[19px] font-semibold leading-none text-pz-soft">+{money(s.amount)}</span>
                <span className="pz-grow h-[5px] bg-pz" style={{ width: `${Math.max(8, (s.amount / top) * 100)}%` }} />
              </li>
            )
          })}
        </ol>
      )}
    </Panel>
  )
}

function PaidToYou({ w, invoices }: { w: PublisherWallet; invoices: InvoiceRow[] }) {
  const paid = w.payouts.filter((p) => p.status === "completed")
  const first = paid[paid.length - 1]
  const recent = w.payouts.slice(0, 3)
  const latest = invoices[0]
  return (
    <Panel className="flex flex-col p-5 sm:p-6">
      <Heading
        title="Paid to you"
        aside={
          w.payouts.length > 0 ? (
            <Link href={href("history")} className="text-[14.5px] font-semibold text-pz-soft hover:text-oz-ink">
              All payments
            </Link>
          ) : undefined
        }
      />
      <p className="mt-4 font-display text-[64px] leading-[0.9] tabular-nums text-oz-good"><CountUp>{money(w.paidOut)}</CountUp></p>
      <p className="mt-2 text-[14.5px] text-oz-muted">
        {paid.length
          ? `In ${paid.length} payment${paid.length === 1 ? "" : "s"} since ${new Date(first.processedAt ?? first.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })}`
          : `Your first payout goes out on a payout day once you reach ${money(w.minimum)}.`}
      </p>
      {recent.length > 0 && (
        <ul className="mt-5 divide-y divide-oz-ink/[0.06] border-y border-oz-ink/[0.06]">
          {recent.map((p) => {
            const st = PAYOUT_STATUS[p.status] ?? PAYOUT_STATUS.cancelled
            return (
              <li key={p.id} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-oz-ink">{day(p.processedAt ?? p.createdAt)}</span>
                  <span className="block truncate text-[13.5px] text-oz-faint">{p.method}</span>
                </span>
                {p.status !== "completed" && <Pill tone={st.tone}>{st.label}</Pill>}
                <span className="num text-[20px] font-semibold text-oz-ink">{money(p.net)}</span>
                {p.status === "completed" ? (
                  <Link href={`/receipt/payout/${p.id}`} target="_blank" aria-label={`Receipt for payout ${p.id}`} className="flex h-8 w-8 items-center justify-center rounded-full text-pz-soft hover:bg-oz-ink/[0.06]">
                    <Receipt className="h-4 w-4" />
                  </Link>
                ) : (
                  <span className="w-8" />
                )}
              </li>
            )
          })}
        </ul>
      )}
      {latest && (
        <Link href={`/invoice/${latest.id}`} className="mt-4 flex items-center gap-3 rounded-2xl bg-oz-ink/[0.04] px-4 py-3 transition-colors hover:bg-oz-ink/[0.07]">
          <FileText className="h-5 w-5 shrink-0 text-pz-soft" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-oz-ink">Invoice for {periodLabel(latest.periodStart, latest.periodEnd)}</span>
            <span className="mt-0.5 flex items-center gap-2 text-[13px] text-oz-faint">
              <Pill tone={(INVOICE_STATUS[latest.status] ?? INVOICE_STATUS.issued).tone}>{(INVOICE_STATUS[latest.status] ?? INVOICE_STATUS.issued).label}</Pill>
              <span className="truncate">{latest.number}</span>
            </span>
          </span>
          <span className="num text-[20px] font-semibold text-oz-ink">{money(latest.total)}</span>
        </Link>
      )}
    </Panel>
  )
}

/* ------------------------------------------------------------------- history */

function BigFigure({ label, value, tone = "text-oz-ink", facts }: { label: string; value: string; tone?: string; facts: [string, string][] }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div>
        <p className="text-[15px] text-oz-muted">{label}</p>
        <p className={cn("mt-1 font-display text-[72px] leading-[0.9] tabular-nums sm:text-[104px]", tone)}><CountUp>{value}</CountUp></p>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-4 pb-1">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[14px] text-oz-muted">{k}</dt>
            <dd className="num mt-1.5 text-[24px] font-semibold leading-none text-oz-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function History({ w, status, settles }: { w: PublisherWallet; status?: string; settles: Map<number, string[]> }) {
  const filters = [
    { key: "", label: "All" },
    { key: "paid", label: "Paid" },
    { key: "sending", label: "Being sent" },
    { key: "returned", label: "Returned" },
  ]
  const active = filters.some((f) => f.key === status) ? (status ?? "") : ""
  const match = (p: WalletPayout) =>
    !active || (active === "paid" ? p.status === "completed" : active === "sending" ? ["pending", "approved", "processing"].includes(p.status) : ["rejected", "failed", "cancelled"].includes(p.status))
  const list = w.payouts.filter(match)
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
      <BigFigure
        label="Paid to you, all time"
        value={money(w.paidOut)}
        tone="text-oz-good"
        facts={[
          [`Paid in ${year}`, money(thisYear)],
          ["Being sent", money(w.inPayout)],
          ["Fees", fees > 0 ? money(fees) : "None"],
        ]}
      />

      <Panel className="p-5 sm:p-6">
        <Heading title="Paid per month" aside={<p className="text-[14px] text-oz-faint">The last 12 months, after fees</p>} />
        <div className="mt-7 flex h-[180px] items-end gap-1.5 sm:gap-2.5" role="list" aria-label="Amount paid per month">
          {months.map((m, i) => (
            <div key={m.key} role="listitem" aria-label={`${m.label}: ${money(m.value)}`} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              {m.value > 0 && <span className="mb-1.5 hidden truncate text-center num text-[13px] font-medium text-oz-body sm:block">{short(m.value)}</span>}
              <span className={cn("pointer-events-none absolute top-0 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-oz-ink/10 bg-[#11231B] px-2 py-1 text-[12.5px] text-white opacity-0 transition-opacity group-hover:opacity-100", tipSide(i, months.length))}>
                {m.label}: {money(m.value)}
              </span>
              <span
                className={cn("block rounded-t-[4px] transition-colors", m.value > 0 ? "bg-pz group-hover:bg-[#F3E6C8]" : "bg-oz-ink/[0.06]")}
                style={{ height: `${m.value > 0 ? Math.max(4, (m.value / top) * 132) : 2}px` }}
              />
              <span className="mt-2 block truncate text-center text-[12px] text-oz-faint">{m.label}</span>
            </div>
          ))}
        </div>
      </Panel>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-[38px] leading-none text-oz-ink sm:text-[46px]">
            {list.length} payout{list.length === 1 ? "" : "s"}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <Link
                key={f.key || "all"}
                href={href("history", f.key ? `status=${f.key}` : "")}
                className={cn("rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition-colors", active === f.key ? "bg-pz text-[#120F0A]" : "bg-oz-ink/[0.05] text-oz-muted hover:text-oz-ink")}
              >
                {f.label}
              </Link>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <Panel>
            <EmptyNote icon={Receipt} title={w.payouts.length ? "Nothing here" : "No payouts yet"} text={w.payouts.length ? "Try another filter." : `Your first payout is created on a payout day once you reach ${money(w.minimum)} in earnings older than ${w.schedule.holdDays} days.`} />
          </Panel>
        ) : (
          <ul className="space-y-2.5">
            {list.map((p) => {
              const st = PAYOUT_STATUS[p.status] ?? PAYOUT_STATUS.cancelled
              const inv = settles.get(p.id)
              const facts = [`Payout #${p.id}`, p.reference ? `Ref ${p.reference}` : "", inv?.length ? `Settles ${inv.join(", ")}` : "", p.status === "rejected" && p.reason ? p.reason : ""].filter(Boolean)
              return (
                <li key={p.id} className="z-ticket grid grid-cols-[minmax(0,1fr)_auto] rounded-[18px] bg-oz-surface" style={{ "--z-stub": "136px" } as CSSProperties}>
                  <div className="flex min-w-0 items-center gap-3.5 px-4 py-3.5 sm:px-5">
                    <DateTile date={new Date(p.processedAt ?? p.createdAt)} />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[16px] font-semibold text-oz-ink">{p.method}</span>
                        <Pill tone={st.tone}>{st.label}</Pill>
                      </span>
                      {p.destination && p.destination !== p.method && <span className="mt-0.5 block truncate text-[14px] text-oz-muted">to {p.destination}</span>}
                      <span className="mt-0.5 block truncate text-[13px] text-oz-faint">{facts.join(", ")}</span>
                    </span>
                  </div>
                  <div className="flex w-[136px] flex-col items-end justify-center gap-1 border-l-2 border-dashed border-oz-canvas bg-oz-raised px-4 py-3">
                    <span className="num text-[21px] font-semibold leading-none text-pz-soft">{money(p.net)}</span>
                    {p.status === "completed" ? (
                      <Link href={`/receipt/payout/${p.id}`} target="_blank" className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-pz-soft hover:text-oz-ink">
                        <Receipt className="h-3.5 w-3.5" /> Receipt
                      </Link>
                    ) : (
                      p.fee > 0 && <span className="text-[12.5px] text-oz-faint">fee {money(p.fee)}</span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ invoices */

function Invoices({ invoices, holdDays }: { invoices: InvoiceRow[]; holdDays: number }) {
  const open = invoices.filter((i) => i.status === "issued")
  const paid = invoices.filter((i) => i.status === "paid")
  return (
    <>
      <BigFigure
        label={open.length ? `Open, paid with your next payouts` : "Nothing open"}
        value={money(open.reduce((t, i) => t + i.total, 0))}
        tone="text-pz-soft"
        facts={[
          ["Paid invoices", money(paid.reduce((t, i) => t + i.total, 0))],
          ["Conversions invoiced", invoices.reduce((t, i) => t + i.conversions, 0).toLocaleString("en-US")],
        ]}
      />
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-[38px] leading-none text-oz-ink sm:text-[46px]">Your statements from OfferZoro</h2>
          <p className="mt-2 max-w-[640px] text-[14.5px] text-oz-muted">
            Each invoice lists what you earned for a month (or for one offer). Open invoices are paid automatically with your next payout once the earnings are {holdDays} days old.
          </p>
        </div>
        {invoices.length === 0 ? (
          <Panel>
            <EmptyNote icon={FileText} title="No invoices yet" text="Invoices appear here when OfferZoro issues them, usually at the start of the month. You'll get a notification and an email." />
          </Panel>
        ) : (
          <ul className="space-y-2.5">
            {invoices.map((i) => {
              const st = INVOICE_STATUS[i.status] ?? INVOICE_STATUS.issued
              return (
                <li key={i.id}>
                  <Link href={`/invoice/${i.id}`} className="z-ticket grid grid-cols-[minmax(0,1fr)_auto] rounded-[18px] bg-oz-surface transition-colors hover:bg-oz-raised" style={{ "--z-stub": "136px" } as CSSProperties}>
                    <span className="flex min-w-0 items-center gap-3.5 px-4 py-3.5 sm:px-5">
                      <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[12px] bg-pz/12 text-pz-text">
                        <FileText className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[16px] font-semibold text-oz-ink">{periodLabel(i.periodStart, i.periodEnd)}</span>
                          <Pill tone={st.tone}>{st.label}</Pill>
                        </span>
                        <span className="mt-0.5 block truncate text-[14px] text-oz-muted">{i.offerName ?? "All offers"}, {i.conversions.toLocaleString("en-US")} conversions</span>
                        <span className="mt-0.5 block truncate text-[13px] text-oz-faint">
                          {i.number}
                          {i.status === "paid" && i.paidAt ? `, paid ${day(i.paidAt)}` : ""}
                        </span>
                      </span>
                    </span>
                    <span className="flex w-[136px] flex-col items-end justify-center gap-1 border-l-2 border-dashed border-oz-canvas bg-oz-raised px-4 py-3">
                      <span className="num text-[21px] font-semibold leading-none text-pz-soft">{money(i.total)}</span>
                      <span className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-pz-soft">
                        View <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}

/* -------------------------------------------------------------------- method */

function Method({ w }: { w: PublisherWallet }) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="space-y-4">
        <h2 className="font-display text-[38px] leading-none text-oz-ink sm:text-[46px]">{w.method ? "Where we send your money" : "Add where we should send your money"}</h2>
        <MethodCard methods={w.methods} current={w.method} look="card" />
        <p className="flex max-w-[460px] items-start gap-2.5 text-[14px] text-oz-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-oz-good" /> For your safety, changing payout details needs a code from your email, and new details wait 24 hours before money is sent to them.
        </p>
      </section>

      <div className="space-y-5">
        <Panel className="overflow-hidden">
          <Heading title="Methods and fees" className="px-5 pt-5 sm:px-6" />
          <ul className="mt-4 divide-y divide-oz-ink/[0.06] border-t border-oz-ink/[0.06]">
            {w.methods.map((m) => (
              <li key={m.key} className={cn("flex items-center gap-3 px-5 py-3.5 sm:px-6", w.method?.key === m.key && "bg-pz/[0.07]")}>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[15.5px] font-semibold text-oz-ink">
                    {m.label}
                    {w.method?.key === m.key && <Pill tone="bg-pz text-[#120F0A]">Yours</Pill>}
                  </span>
                  <span className="block text-[13.5px] text-oz-muted">{m.blurb}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="num block text-[16px] font-semibold leading-none text-oz-ink">${m.minimum} min</span>
                  <span className="mt-1 block text-[13px] text-oz-muted">
                    {m.feeFixed > 0 || m.feePercent > 0 ? [m.feePercent > 0 ? `${m.feePercent}%` : "", m.feeFixed > 0 ? `$${m.feeFixed}` : ""].filter(Boolean).join(" + ") + " fee" : "No fee"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="p-5 sm:p-6">
          <Heading title={w.schedule.label} />
          <ul className="mt-4 space-y-3 text-[14.5px] text-oz-body">
            <li className="flex gap-3">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-pz-soft" /> Payouts are created automatically on each payout day (India time) and usually arrive within 1 to 3 business days.
            </li>
            <li className="flex gap-3">
              <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-pz-soft" /> Earnings join a payout once their conversion is {w.schedule.holdDays} days old, so advertisers can confirm them.
            </li>
            <li className="flex gap-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-pz-soft" /> You get an invoice for each month and an email when each payment is sent, with a receipt.
            </li>
          </ul>
        </Panel>
      </div>
    </div>
  )
}
