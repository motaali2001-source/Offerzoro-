"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowUpRight, Check, Info, Loader2, Send } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { withdrawNow } from "@/app/actions/publisher-wallet"
import { money, weekdayDate } from "@/components/publisher/wallet/format"
import { cn } from "@/lib/utils"

/*
 * Withdraw now: a button (white pill, Midnight look) that opens a sheet to
 * take unlocked money before the payout day, with the early fee shown first.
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

const WHITE =
  "inline-flex items-center justify-center gap-2 rounded-full bg-white font-semibold text-[#07080C] shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_10px_30px_-10px_rgba(124,92,255,0.85)] transition-[background-color,transform,opacity] hover:bg-white/90 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45"

export function WithdrawButton({ info, startOpen = false, className }: { info: WithdrawInfo; startOpen?: boolean; className?: string }) {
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
      <button type="button" onClick={show} className={cn(WHITE, "h-9 px-4 text-[13.5px]", className)}>
        <ArrowUpRight className="h-4 w-4" /> Withdraw now
      </button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          aria-describedby={undefined}
          className="grid-cols-[minmax(0,1fr)] gap-0 overflow-hidden rounded-[24px] border-white/10 bg-[#0C0D15] p-0 text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] sm:max-w-[440px] max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-64 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.35),transparent)]" />
          <WithdrawBody key={round} info={info} onClose={() => change(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}

function Eyebrow() {
  return <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/45">Withdraw now</p>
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
      <div className="relative flex min-w-0 flex-col items-center px-6 pb-7 pt-9 text-center sm:px-7">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#3DDC97]/15 text-[#3DDC97] ring-8 ring-[#3DDC97]/[0.06]">
          <Check className="h-8 w-8" strokeWidth={2.6} />
        </span>
        <DialogTitle className="mt-5 font-display text-[26px] font-semibold leading-tight tracking-[-0.035em] text-white">Withdrawal requested</DialogTitle>
        <DialogDescription className="mt-2.5 max-w-[330px] text-[14.5px] leading-relaxed text-white/60">
          {money(done.net)} is on its way to {info.method.label} {info.method.destination}. We send it within 2 business days{info.emails ? " and email you when it's sent" : ""}.
        </DialogDescription>
        <button type="button" onClick={onClose} className={cn(WHITE, "mt-7 h-11 w-full text-[14.5px]")}>
          Done
        </button>
      </div>
    )
  }

  if (reason || !info.method) {
    const noMethod = !info.method
    return (
      <div className="relative min-w-0 px-6 pb-6 pt-7 sm:px-7">
        <Eyebrow />
        <DialogTitle className="mt-2 font-display text-[26px] font-semibold leading-tight tracking-[-0.035em] text-white">Not available right now</DialogTitle>
        <div className="mt-5 flex gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#C2B6FF]" />
          <p className="text-[14.5px] leading-relaxed text-white/75">{reason ?? "Add a payout method to get paid."}</p>
        </div>
        <div className="mt-6 flex justify-end">
          {noMethod ? (
            <Link href="/publisher/payments?tab=settings" className={cn(WHITE, "h-11 w-full px-5 text-[14.5px] sm:w-auto")}>
              Add a payout method
            </Link>
          ) : (
            <button type="button" onClick={onClose} className={cn(WHITE, "h-11 w-full px-6 text-[14.5px] sm:w-auto")}>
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
    <div className="relative min-w-0 px-6 pb-6 pt-7 sm:px-7">
      <Eyebrow />
      <DialogTitle className="mt-2 font-display text-[26px] font-semibold leading-tight tracking-[-0.035em] text-white">Get your money now</DialogTitle>
      <p className="mt-1.5 text-[14px] leading-relaxed text-white/55">Take unlocked money before your payout on {weekdayDate(info.nextRun)}.</p>

      <label className="mt-5 block">
        <span className="sr-only">Amount to withdraw, in US dollars</span>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-2xl border bg-white/[0.04] py-2 pl-4 pr-2 transition-colors",
            tooMuch || tooLittle ? "border-[#FF8080]/60" : "border-white/10 focus-within:border-[#7C5CFF]",
          )}
        >
          <span className="font-display text-[30px] font-semibold leading-none text-white/35">$</span>
          <input
            value={value}
            onChange={(e) => edit(e.target.value)}
            inputMode="decimal"
            size={1}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={tooMuch || tooLittle}
            placeholder="0.00"
            className="h-12 min-w-0 flex-1 bg-transparent font-display text-[34px] font-semibold leading-none tracking-[-0.03em] text-white tabular-nums outline-none placeholder:text-white/20"
          />
          <button
            type="button"
            onClick={() => edit(info.available.toFixed(2))}
            className="shrink-0 rounded-full bg-white/[0.08] px-3.5 py-1.5 text-[13px] font-semibold text-white/85 transition-colors hover:bg-white/[0.14] hover:text-white"
          >
            Max
          </button>
        </span>
      </label>
      <p className={cn("mt-2 text-[13px] leading-snug", tooMuch || tooLittle ? "text-[#FF8080]" : "text-white/50")} aria-live="polite">
        {note}
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#C2B6FF]">
          <Send className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-white">To {method.label}</span>
          <span className="block truncate text-[12.5px] text-white/45">{method.destination}</span>
        </span>
        <Link href="/publisher/payments?tab=settings" className="shrink-0 rounded-full px-2.5 py-1 text-[13px] font-medium text-[#C2B6FF] hover:bg-white/[0.05] hover:text-white">
          Change
        </Link>
      </div>

      <dl className="mt-5 space-y-2 text-[14px]">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-white/55">Early withdrawal fee{pct ? ` (${pct})` : ""}</dt>
          <dd className="font-display font-semibold tabular-nums text-white">{q.earlyFee > 0 ? `\u2212 ${money(q.earlyFee)}` : "None"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-white/55">{method.label} fee</dt>
          <dd className="font-display font-semibold tabular-nums text-white">{q.methodFee > 0 ? `\u2212 ${money(q.methodFee)}` : "No fee"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-white/[0.08] pt-3">
          <dt className="text-[14.5px] font-medium text-white">You get</dt>
          <dd className="font-display text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#C2B6FF]">{money(q.net)}</dd>
        </div>
      </dl>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-[#FF8080]/25 bg-[#EF4444]/10 px-3.5 py-2.5 text-[13.5px] text-[#FF8080]">
          {error}
        </p>
      )}

      <button type="button" disabled={!can || busy} onClick={submit} className={cn(WHITE, "mt-6 h-12 w-full text-[15px]")}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {busy ? "Sending your request" : can ? `Withdraw ${money(q.amount)}` : "Withdraw"}
      </button>
      <p className="mt-3 text-center text-[12.5px] leading-snug text-white/40">
        We send it within 2 business days. To skip the early fee, wait for your payout on {weekdayDate(info.nextRun)}.
      </p>
    </div>
  )
}
