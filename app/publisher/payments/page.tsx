import type { CSSProperties, ReactNode } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, CalendarClock, ChevronLeft, CircleDollarSign, FileText, Hourglass, ShieldCheck } from "lucide-react"
import { EmptyNote, Screen, ScreenHeader } from "@/components/publisher/studio"
import { MethodCard } from "@/components/publisher/payout-method-editor"
import { CountUp } from "@/components/publisher/motion"
import { LedgerTable } from "@/components/publisher/wallet/ledger-table"
import { PayoutRules } from "@/components/publisher/wallet/payout-rules"
import { SettingsLink, UnlockingChip, WalletActions, type WithdrawInfo } from "@/components/publisher/wallet/withdraw"
import { money, monthName, monthShort, shortMoney, weekdayDate } from "@/components/publisher/wallet/format"
import { loadPublisherWallet, type PublisherWallet } from "@/lib/payouts/publisher"
import { loadBreakdown, loadLedger, type Breakdown } from "@/lib/payouts/ledger"
import { todayInTz } from "@/lib/payouts/config"
import { invoicesForPublisher, periodLabel, type InvoiceRow } from "@/lib/invoices/core"
import { getRequestSession } from "@/lib/session"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Wallet | OfferZoro Publisher",
  description: "Your balance, every movement of money, withdrawals, statements and how you get paid",
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const whole = (v: number) => `$${v.toLocaleString("en-US", { maximumFractionDigits: v % 1 ? 2 : 0, minimumFractionDigits: v % 1 ? 2 : 0 })}`

const INVOICE_STATUS: Record<string, { label: string; tone: string }> = {
  issued: { label: "Open", tone: "bg-pz/15 text-pz-soft" },
  paid: { label: "Paid", tone: "bg-oz-good/15 text-oz-good" },
}
const SENDING = ["pending", "approved", "processing"]

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; withdraw?: string }> }) {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")
  const w = await loadPublisherWallet(session.user.id)
  if (!w) redirect("/publisher")
  const sp = await searchParams

  if (sp.tab === "invoices") {
    const invoices = await invoicesForPublisher(w.affiliateId)
    return (
      <Screen>
        <SubHeader title="Statements" subtitle="Your invoices from OfferZoro, one for each month or offer." />
        <Invoices invoices={invoices} holdDays={w.schedule.holdDays} />
      </Screen>
    )
  }
  if (sp.tab === "method") {
    return (
      <Screen>
        <SubHeader title="Payout methods" subtitle="Where we send your money, and what each method costs." />
        <Method w={w} />
      </Screen>
    )
  }

  const today = todayInTz()
  const history = sp.tab === "history"
  const [ledger, breakdown, invoices] = await Promise.all([
    loadLedger(w.affiliateId, { filter: history ? "payouts" : "all", limit: 12 }),
    loadBreakdown(w.affiliateId),
    invoicesForPublisher(w.affiliateId),
  ])
  const method = w.method ? (w.methods.find((m) => m.key === w.method!.key) ?? null) : null
  const floor = method ? method.minimum : w.methods.length ? Math.min(...w.methods.map((m) => m.minimum)) : w.minimum
  const info: WithdrawInfo = {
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
      <ScreenHeader title="Wallet" subtitle="Your balance, every movement of money, and how you get paid." />

      <section aria-label="Your balance" className="pz-card relative overflow-hidden rounded-[28px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[340px] bg-[radial-gradient(54%_100%_at_50%_0%,var(--pz-glow-a),transparent_74%)]" />
        <div className="relative flex flex-col items-center px-5 pb-8 pt-8 text-center sm:px-10 sm:pb-10 sm:pt-10">
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13.5px] font-medium text-oz-muted ring-1 ring-inset ring-oz-ink/[0.1]">
            <CircleDollarSign className="h-3.5 w-3.5" /> US dollars
          </span>
          <p className="mt-5 text-[16px] text-oz-muted">Available to withdraw</p>
          <p className="mt-2 font-display text-[80px] leading-[0.88] tracking-[-0.01em] text-pz-soft sm:text-[124px]">
            <CountUp>{money(w.early.available)}</CountUp>
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Chip>
              Total balance <span className="num font-semibold text-oz-ink">{money(w.balance)}</span>
            </Chip>
            <UnlockingChip amount={w.maturing} days={w.maturingSoon} holdDays={w.schedule.holdDays} />
            {w.pendingApproval > 0 && (
              <Chip title="Waiting for advertisers to approve. Not in your balance yet.">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-oz-warn" />
                <span className="num font-semibold text-oz-ink">{money(w.pendingApproval)}</span> in review
              </Chip>
            )}
            {w.inPayout > 0 && (
              <Chip>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-oz-info" />
                <span className="num font-semibold text-oz-ink">{money(w.inPayout)}</span> being sent
              </Chip>
            )}
          </div>
          <WalletActions info={info} openInvoices={invoices.filter((i) => i.status === "issued").length} startOpen={sp.withdraw === "1"} />
        </div>
        <NextPayout w={w} />
      </section>

      <LedgerTable initial={ledger} initialFilter={history ? "payouts" : "all"} today={today} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <WhereFrom b={breakdown} />
        <PayoutRules
          autoPayout={w.prefs.autoPayout}
          minimum={w.prefs.minimum}
          floor={floor}
          floorNote={`${whole(floor)} lowest${method ? ` for ${method.label}` : ""}`}
          schedule={w.schedule.label}
          emails={w.prefs.emails}
          methods={w.savedMethods}
          waiting={Boolean(w.method?.waiting)}
        />
      </div>
    </Screen>
  )
}

/* ------------------------------------------------------------------- pieces */

function SubHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <Link href="/publisher/payments" className="inline-flex items-center gap-1 rounded-full py-1 pr-3 text-[15px] font-medium text-oz-muted transition-colors hover:text-oz-ink">
        <ChevronLeft className="h-4 w-4" /> Wallet
      </Link>
      <ScreenHeader className="mt-2" title={title} subtitle={subtitle} />
    </div>
  )
}

function Chip({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="inline-flex items-center gap-1.5 rounded-full bg-oz-ink/[0.05] px-3 py-1.5 text-[14px] text-oz-body ring-1 ring-inset ring-oz-ink/[0.08]">
      {children}
    </span>
  )
}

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

/** The line under the balance: when money next goes out, or why it won't. */
function NextPayout({ w }: { w: PublisherWallet }) {
  const when = weekdayDate(w.schedule.nextRun)
  const sending = w.payouts.find((p) => SENDING.includes(p.status))
  const link = "shrink-0 rounded-full px-2 py-1 text-[14.5px] font-semibold text-pz-text transition-colors hover:text-oz-ink"
  let tone = "bg-oz-ink/[0.07] text-oz-body"
  let text: ReactNode
  let action: ReactNode = <SettingsLink className={link}>Change</SettingsLink>
  if (w.hold.on) {
    tone = "bg-oz-warn/15 text-oz-warn"
    text = <>Your payouts are on hold{w.hold.reason ? `: ${w.hold.reason}` : ""}. Your balance is safe. Message support and we&apos;ll sort it out.</>
    action = null
  } else if (sending) {
    tone = "bg-oz-info/15 text-oz-info"
    text = (
      <>
        <span className="num font-semibold text-oz-ink">{money(sending.net)}</span> is being sent to {sending.method}. It usually arrives within 1 to 3 business days of being sent.
      </>
    )
  } else if (!w.method) {
    text = <>Add a payout method so we can pay you.</>
    action = (
      <Link href="/publisher/payments?tab=method" className={link}>
        Add
      </Link>
    )
  } else if (!w.prefs.autoPayout) {
    text = <>Automatic payouts are off. Use Withdraw whenever you like.</>
    action = <SettingsLink className={link}>Turn on</SettingsLink>
  } else if (w.estimate.ready) {
    tone = "bg-oz-good/15 text-oz-good"
    text = (
      <>
        Next automatic payout <span className="font-semibold text-oz-ink">{when}</span>: <span className="num font-semibold text-oz-ink">{money(w.estimate.net)}</span> to {w.method.label}{" "}
        <span className="whitespace-nowrap">{w.method.destination}</span>
        {w.estimate.fee > 0 ? `, after a ${money(w.estimate.fee)} fee` : ""}
      </>
    )
  } else {
    text = (
      <>
        Next payout day <span className="font-semibold text-oz-ink">{when}</span>. {w.estimate.reason}
      </>
    )
  }
  return (
    <div className="relative flex items-center gap-3 border-t border-oz-ink/[0.07] bg-oz-ink/[0.025] px-5 py-3.5 sm:px-7">
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", tone)}>
        <CalendarClock className="h-[18px] w-[18px]" />
      </span>
      <p className="min-w-0 flex-1 text-left text-[14.5px] leading-snug text-oz-body">{text}</p>
      {action}
    </div>
  )
}

/** This month by source (ranked bars, one colour), and the months before it. */
function WhereFrom({ b }: { b: Breakdown }) {
  const name = monthName(b.month)
  // Months from the first one with money in it, and at least the last three.
  const first = b.months.findIndex((m) => m.amount > 0)
  const months = b.months.slice(Math.min(first < 0 ? b.months.length : first, b.months.length - 3))
  const top = Math.max(...months.map((m) => m.amount), 0.01)
  const count = (key: string, n: number) =>
    key === "bonus" ? `On ${n.toLocaleString("en-US")} conversion${n === 1 ? "" : "s"}` : key === "offerwall" || key === "link" || key === "smart" ? `${n.toLocaleString("en-US")} conversion${n === 1 ? "" : "s"}` : null
  return (
    <section aria-labelledby="where-title" className="pz-card rounded-[24px] p-5 sm:p-6">
      <h2 id="where-title" className="text-[20px] font-semibold leading-tight text-oz-ink">
        Where your money came from
      </h2>
      <p className="mt-1 text-[14.5px] text-oz-muted">{name} so far</p>
      <p className="num mt-5 text-[46px] font-semibold leading-none text-oz-ink">
        <CountUp>{money(b.total)}</CountUp>
      </p>
      <p className="mt-2 text-[14.5px] text-oz-muted">
        Earned in {name}.{b.reversed > 0 ? ` ${money(b.reversed)} was reversed or taken off.` : ""}
      </p>

      {b.sources.length ? (
        <ul className="mt-6 space-y-4">
          {b.sources.map((s, i) => {
            const share = b.total > 0 ? (s.amount / b.total) * 100 : 0
            const c = count(s.key, s.count)
            return (
              <li key={s.key}>
                <div className="flex items-baseline gap-2">
                  <span className="text-[15px] font-medium text-oz-ink">{s.label}</span>
                  <span className="num text-[13.5px] text-oz-faint">{share > 0 && share < 1 ? "<1" : Math.round(share)}%</span>
                  <span className="num ml-auto text-[15px] font-semibold text-oz-ink">{money(s.amount)}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-oz-ink/[0.07]">
                  <div className="pz-grow h-full rounded-full bg-[var(--pz-bar)]" style={{ width: `${Math.max(share, 0.8)}%`, animationDelay: `${250 + i * 90}ms` }} />
                </div>
                {c && <p className="mt-1.5 text-[13.5px] text-oz-faint">{c}</p>}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl bg-oz-ink/[0.04] px-4 py-3.5 text-[14.5px] text-oz-muted">Nothing yet this month. Earnings show here as advertisers approve them.</p>
      )}

      <div className="mt-7 border-t border-oz-ink/[0.07] pt-5">
        <p className="text-[14.5px] font-medium text-oz-body">By month</p>
        <ol className="mt-3 flex h-[150px] items-end gap-2 sm:gap-3">
          {months.map((m, i) => {
            const current = m.month === b.month
            const h = m.amount > 0 ? Math.max(6, (m.amount / top) * 100) : 3
            return (
              <li
                key={m.month}
                tabIndex={0}
                aria-label={`${monthName(m.month)}${current ? " so far" : ""}: ${money(m.amount)}`}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-pz/60"
              >
                <span
                  aria-hidden="true"
                  className={cn("num mb-1.5 text-[13px] font-semibold transition-colors", current ? "text-oz-ink" : "text-transparent group-hover:text-oz-body group-focus-visible:text-oz-body")}
                >
                  {shortMoney(m.amount)}
                </span>
                <span
                  aria-hidden="true"
                  className={cn("pz-bar block w-full max-w-[76px] rounded-b-[2px] rounded-t-[4px] transition-colors", current ? "bg-[var(--pz-bar)]" : "bg-[var(--pz-bar-mute)] group-hover:bg-oz-ink/30")}
                  style={{ height: h, animationDelay: `${300 + i * 70}ms` }}
                />
                <span aria-hidden="true" className="mt-2 whitespace-nowrap text-[13px] text-oz-muted">
                  {monthShort(m.month)}
                  {current ? " so far" : ""}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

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
        <p className="max-w-[640px] text-[15px] leading-relaxed text-oz-muted">
          Each invoice lists what you earned for a month (or for one offer). Open invoices are paid with your next payout once the earnings are {holdDays} days old.
        </p>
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
