"use client"

import { useState, useTransition, type ComponentType, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowUpRight, Check, ChevronDown, CreditCard, FileText, Info, Loader2, Send, SlidersHorizontal } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { withdrawNow } from "@/app/actions/publisher-wallet"
import { money, weekdayDate } from "@/components/publisher/wallet/format"
import { cn } from "@/lib/utils"

/*
 * The Wallet's round buttons (Withdraw, Payout settings, Statements,
 * Methods), the Withdraw now sheet, and the "unlocking" chip that lists the
 * days held money becomes available.
 */

export interface WithdrawInfo {
  /** Unlocked money (past the hold) that can go out now. */
  available: number
  /** Still in the hold. */
  maturing: number
  /** Smallest withdrawal (the early minimum or the method's, whichever is higher). */
  minimum: number
  feePercent: number
  feeFixed: number
  enabled: boolean
  /** Why money can't go out now, when it can't. */
  blocked: string | null
  method: { label: string; destination: string; feeFixed: number; feePercent: number } | null
  /** YYYY-MM-DD of the next payout day. */
  nextRun: string
  holdDays: number
  emails: boolean
}

const r2 = (v: number) => Math.round(v * 100) / 100

/** The same sums the server makes when the withdrawal is created. */
function quote(info: WithdrawInfo, amount: number) {
  const a = r2(amount)
  const methodFee = info.method ? Math.min(a, r2(info.method.feeFixed + (a * info.method.feePercent) / 100)) : 0
  const earlyFee = Math.max(0, Math.min(a - methodFee, r2(info.feeFixed + (a * info.feePercent) / 100)))
  return { amount: a, methodFee, earlyFee, net: Math.max(0, r2(a - methodFee - earlyFee)) }
}

const CTA =
  "inline-flex h-[52px] items-center justify-center gap-2 rounded-full bg-[image:var(--pz-cta-grad)] px-6 text-[16px] font-semibold text-[var(--pz-on-cta)] shadow-[inset_0_1px_0_var(--pz-cta-edge),0_14px_30px_-14px_var(--pz-cta-glow)] transition-[transform,opacity,filter] duration-200 hover:brightness-[1.06] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45"

/** Scroll to the payout settings card and light it up for a moment. */
export function goToSettings() {
  const el = document.getElementById("payout-settings")
  if (!el) return
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" })
  el.removeAttribute("data-flash")
  void el.offsetWidth
  el.setAttribute("data-flash", "")
  window.setTimeout(() => el.removeAttribute("data-flash"), 1700)
}

export function SettingsLink({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={goToSettings} className={className}>
      {children}
    </button>
  )
}

function RoundAction({
  icon: Icon,
  label,
  short,
  primary,
  href,
  onClick,
  badge,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
  label: string
  short?: string
  primary?: boolean
  href?: string
  onClick?: () => void
  badge?: number
}) {
  const body = (
    <>
      <span
        className={cn(
          "relative flex h-14 w-14 items-center justify-center rounded-full transition-[transform,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 group-active:scale-95 sm:h-[62px] sm:w-[62px]",
          primary
            ? "bg-[image:var(--pz-cta-grad)] text-[var(--pz-on-cta)] shadow-[inset_0_1px_0_var(--pz-cta-edge),0_14px_30px_-12px_var(--pz-cta-glow)]"
            : "bg-oz-ink/[0.06] text-oz-ink ring-1 ring-inset ring-oz-ink/[0.09] group-hover:bg-oz-ink/[0.1]",
        )}
      >
        <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
        {badge ? (
          <span className="pz-pop absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-[#D93036] px-1.5 text-[12px] font-bold text-white ring-2 ring-[var(--pz-card-a)]">
            {badge}
          </span>
        ) : null}
      </span>
      <span className="mt-2.5 text-[14px] font-medium leading-tight text-oz-body transition-colors group-hover:text-oz-ink">
        {short ? (
          <>
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </span>
    </>
  )
  const cls = "group flex flex-col items-center rounded-2xl px-1 py-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-pz/60"
  const aria = badge ? `${label}, ${badge} open` : label
  return href ? (
    <Link href={href} className={cls} aria-label={aria}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-label={aria}>
      {body}
    </button>
  )
}

export function WalletActions({ info, openInvoices, startOpen = false }: { info: WithdrawInfo; openInvoices: number; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen)
  // A fresh form each time the sheet opens.
  const [round, setRound] = useState(0)
  const show = () => {
    setRound((n) => n + 1)
    setOpen(true)
  }
  const change = (o: boolean) => {
    setOpen(o)
    if (!o && window.location.search.includes("withdraw=")) {
      const u = new URL(window.location.href)
      u.searchParams.delete("withdraw")
      window.history.replaceState(window.history.state, "", u.toString())
    }
  }
  return (
    <>
      <div className="mt-8 grid w-full max-w-[468px] grid-cols-4 gap-1 sm:gap-3">
        <RoundAction primary icon={ArrowUpRight} label="Withdraw" onClick={show} />
        <RoundAction icon={SlidersHorizontal} label="Payout settings" short="Settings" onClick={goToSettings} />
        <RoundAction icon={FileText} label="Statements" href="/publisher/payments?tab=invoices" badge={openInvoices} />
        <RoundAction icon={CreditCard} label="Methods" href="/publisher/payments?tab=method" />
      </div>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          aria-describedby={undefined}
          className="gap-0 overflow-hidden rounded-[28px] border-oz-ink/10 p-0 sm:max-w-[452px] max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] max-sm:data-[state=open]:slide-in-from-bottom-10 max-sm:data-[state=open]:zoom-in-100"
        >
          <WithdrawBody key={round} info={info} onClose={() => change(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}

function WithdrawBody({ info, onClose }: { info: WithdrawInfo; onClose: () => void }) {
  const router = useRouter()
  const [value, setValue] = useState(info.available > 0 ? info.available.toFixed(2) : "")
  const [done, setDone] = useState<{ net: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, start] = useTransition()

  const reason = !info.enabled ? `Withdrawing early isn't available right now. Your money goes out by itself on ${weekdayDate(info.nextRun)}.` : info.blocked

  if (done && info.method) {
    return (
      <div className="flex flex-col items-center px-6 pb-8 pt-10 text-center sm:px-8">
        <span className="pz-pop flex h-[72px] w-[72px] items-center justify-center rounded-full bg-oz-good/15 text-oz-good ring-8 ring-oz-good/[0.06]">
          <Check className="h-9 w-9" strokeWidth={2.6} />
        </span>
        <DialogTitle className="mt-6 font-display text-[40px] font-normal leading-none text-oz-ink">Withdrawal requested</DialogTitle>
        <DialogDescription className="mt-3 max-w-[330px] text-[15.5px] leading-relaxed text-oz-muted">
          {money(done.net)} is on its way to {info.method.label} {info.method.destination}. We send it within 2 business days{info.emails ? " and email you when it's sent" : ""}.
        </DialogDescription>
        <button type="button" onClick={onClose} className={cn(CTA, "mt-8 w-full")}>
          Done
        </button>
      </div>
    )
  }

  if (reason || !info.method) {
    const noMethod = !info.method
    return (
      <div className="px-6 pb-7 pt-8 sm:px-8">
        <DialogTitle className="font-display text-[40px] font-normal leading-none text-oz-ink">Withdraw now</DialogTitle>
        <div className="mt-6 flex gap-3 rounded-2xl bg-oz-ink/[0.045] p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-pz-text" />
          <p className="text-[15.5px] leading-relaxed text-oz-body">{reason ?? "Add a payout method to get paid."}</p>
        </div>
        <div className="mt-7 flex justify-end">
          {noMethod ? (
            <Link href="/publisher/payments?tab=method" className={cn(CTA, "w-full sm:w-auto")}>
              Add a payout method
            </Link>
          ) : (
            <button type="button" onClick={onClose} className={cn(CTA, "w-full sm:w-auto sm:min-w-[120px]")}>
              OK
            </button>
          )}
        </div>
      </div>
    )
  }

  const method = info.method
  const amount = Number.parseFloat(value) || 0
  const q = quote(info, amount)
  const tooMuch = amount > info.available + 1e-9
  const tooLittle = amount > 0 && amount < info.minimum
  const can = amount > 0 && !tooMuch && !tooLittle && q.net > 0
  const pct = [info.feePercent > 0 ? `${info.feePercent}%` : "", info.feeFixed > 0 ? money(info.feeFixed) : ""].filter(Boolean).join(" + ")
  const note = tooMuch
    ? `You can withdraw up to ${money(info.available)} now. The rest is still in the ${info.holdDays}-day hold.`
    : tooLittle
      ? `The smallest withdrawal to ${method.label} is ${money(info.minimum)}.`
      : `Up to ${money(info.available)} is unlocked.${info.maturing > 0 ? ` ${money(info.maturing)} more unlocks over the next ${info.holdDays} days.` : ""}`

  const edit = (raw: string) => {
    const v = raw.replace(/[^\d.]/g, "")
    const [whole, ...rest] = v.split(".")
    setValue(rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole)
    setError(null)
  }
  const submit = () => {
    setError(null)
    start(async () => {
      const res = await withdrawNow(q.amount)
      if ("error" in res) {
        setError(res.error)
        return
      }
      setDone({ net: res.quote.net })
      router.refresh()
    })
  }

  return (
    <div className="px-6 pb-6 pt-8 sm:px-8 sm:pb-7">
      <DialogTitle className="font-display text-[40px] font-normal leading-none text-oz-ink">Withdraw now</DialogTitle>
      <p className="mt-2.5 text-[15px] leading-relaxed text-oz-muted">Take unlocked money before your payout on {weekdayDate(info.nextRun)}.</p>

      <label className="mt-6 block">
        <span className="sr-only">Amount to withdraw, in US dollars</span>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-[20px] bg-oz-ink/[0.045] py-2.5 pl-4 pr-2.5 ring-1 ring-inset transition-shadow",
            tooMuch || tooLittle ? "ring-oz-bad/60" : "ring-oz-ink/10 focus-within:ring-2 focus-within:ring-pz/70",
          )}
        >
          <span className="num text-[34px] font-semibold leading-none text-oz-faint">$</span>
          <input
            value={value}
            onChange={(e) => edit(e.target.value)}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={tooMuch || tooLittle}
            className="num h-12 min-w-0 flex-1 bg-transparent text-[40px] font-semibold leading-none text-oz-ink outline-none placeholder:text-oz-ghost"
            placeholder="0.00"
          />
          <button
            type="button"
            onClick={() => edit(info.available.toFixed(2))}
            className="shrink-0 rounded-full bg-oz-ink/[0.08] px-3.5 py-2 text-[14px] font-semibold text-oz-ink transition-colors hover:bg-oz-ink/[0.14]"
          >
            Max
          </button>
        </span>
      </label>
      <p className={cn("mt-2 text-[14px] leading-snug", tooMuch || tooLittle ? "text-oz-bad" : "text-oz-muted")} aria-live="polite">
        {note}
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-[18px] px-4 py-3 ring-1 ring-inset ring-oz-ink/10">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-oz-ink/[0.06] text-oz-ink">
          <Send className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-oz-ink">To {method.label}</span>
          <span className="block truncate text-[14px] text-oz-muted">{method.destination}</span>
        </span>
        <Link href="/publisher/payments?tab=method" className="shrink-0 rounded-full px-2 py-1 text-[14px] font-semibold text-pz-text hover:text-oz-ink">
          Change
        </Link>
      </div>

      <dl className="mt-5 space-y-2.5 text-[15px]">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-oz-muted">Early withdrawal fee{pct ? ` (${pct})` : ""}</dt>
          <dd className="num font-medium text-oz-ink">{q.earlyFee > 0 ? `\u2212${money(q.earlyFee)}` : "None"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-oz-muted">{method.label} fee</dt>
          <dd className="num font-medium text-oz-ink">{q.methodFee > 0 ? `\u2212${money(q.methodFee)}` : "No fee"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-dashed border-oz-ink/15 pt-3">
          <dt className="text-[16px] font-semibold text-oz-ink">You get</dt>
          <dd className="num text-[30px] font-semibold leading-none text-oz-ink">{money(q.net)}</dd>
        </div>
      </dl>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-oz-bad/10 px-3.5 py-2.5 text-[14.5px] text-oz-bad">
          {error}
        </p>
      )}

      <button type="button" disabled={!can || busy} onClick={submit} className={cn(CTA, "mt-6 w-full")}>
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
        {busy ? "Sending your request" : can ? `Withdraw ${money(q.amount)}` : "Withdraw"}
      </button>
      <p className="mt-3 text-center text-[13.5px] leading-snug text-oz-faint">
        We send it within 2 business days. To skip the early fee, wait for your payout on {weekdayDate(info.nextRun)}.
      </p>
    </div>
  )
}

/** "$310.28 unlocking": opens the days the held money becomes available. */
export function UnlockingChip({ amount, days, holdDays }: { amount: number; days: { date: string; amount: number }[]; holdDays: number }) {
  if (amount <= 0) return null
  return (
    <Popover>
      <PopoverTrigger className="inline-flex items-center gap-1.5 rounded-full bg-oz-ink/[0.05] px-3 py-1.5 text-[14px] text-oz-body ring-1 ring-inset ring-oz-ink/[0.08] transition-colors hover:bg-oz-ink/[0.09] data-[state=open]:bg-oz-ink/[0.09]">
        <span className="h-2 w-2 rounded-full bg-pz" aria-hidden="true" />
        <span className="num font-semibold text-oz-ink">{money(amount)}</span> unlocking
        <ChevronDown className="h-3.5 w-3.5 text-oz-faint" />
      </PopoverTrigger>
      <PopoverContent align="center" className="w-[300px] rounded-2xl p-0">
        <div className="px-4 pb-2 pt-4">
          <p className="text-[15.5px] font-semibold text-oz-ink">Unlocking soon</p>
          <p className="mt-1 text-[13.5px] leading-snug text-oz-muted">New earnings wait {holdDays} days so advertisers can confirm them. They become available on these days.</p>
        </div>
        <ul className="max-h-[260px] overflow-y-auto px-2 pb-2">
          {days.map((d) => (
            <li key={d.date} className="flex items-center justify-between rounded-xl px-2 py-2 text-[14.5px] hover:bg-oz-ink/[0.04]">
              <span className="text-oz-body">{weekdayDate(d.date)}</span>
              <span className="num font-semibold text-oz-ink">+{money(d.amount)}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
