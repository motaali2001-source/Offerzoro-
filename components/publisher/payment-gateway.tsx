"use client"

import { useState, useTransition } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import {
  ArrowUpRight,
  Bitcoin,
  Building2,
  CheckCircle2,
  Clock3,
  Download,
  Loader2,
  Plus,
  ReceiptText,
  Wallet,
  WalletCards,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmptyNote, Label as CardLabel, ScreenHeader, StatusChip, Surface } from "@/components/publisher/studio"
import { LocalTime, formatLocal } from "@/components/shared/local-time"
import { requestPayout, updatePaymentMethod } from "@/app/actions/publisher"
import { CRYPTO_CURRENCIES } from "@/lib/banks-database"
import type { PaymentSummary } from "@/lib/publisher-payments"
import { cn } from "@/lib/utils"

const fetcher = async (url: string) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error("Failed to load")
  return r.json()
}

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const METHOD_META: Record<string, { label: string; icon: typeof Wallet; tint: string }> = {
  paypal: { label: "PayPal", icon: Wallet, tint: "bg-oz-info-soft text-oz-info" },
  bank: { label: "Bank account", icon: Building2, tint: "bg-oz-good-soft text-oz-good" },
  crypto: { label: "Crypto wallet", icon: Bitcoin, tint: "bg-oz-warn-soft text-oz-warn" },
}

const PAYOUT_STATUS: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "default" }> = {
  pending: { label: "Requested", variant: "warning" },
  approved: { label: "Approved", variant: "default" },
  completed: { label: "Paid", variant: "success" },
  paid: { label: "Paid", variant: "success" },
  rejected: { label: "Rejected", variant: "destructive" },
}

function MethodDialog({
  open,
  onOpenChange,
  current,
  onSaved,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  current: PaymentSummary["method"]
  onSaved: () => void
}) {
  const [type, setType] = useState<"paypal" | "bank" | "crypto">((current?.type as "paypal") || "paypal")
  const [paypal, setPaypal] = useState(current?.type === "paypal" ? current.details : "")
  const [bankName, setBankName] = useState("")
  const [bankAccount, setBankAccount] = useState("")
  const [bankCode, setBankCode] = useState("")
  const [crypto, setCrypto] = useState("")
  const [wallet, setWallet] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()

  const save = () => {
    setError(null)
    let details = ""
    if (type === "paypal") details = paypal.trim()
    if (type === "bank") {
      if (!bankName.trim() || bankAccount.trim().length < 4 || !bankCode.trim()) {
        setError("Enter the account holder, account number and bank code (IFSC, SWIFT or routing).")
        return
      }
      details = `${bankName.trim()} · A/C ${bankAccount.trim()} · ${bankCode.trim().toUpperCase()}`
    }
    if (type === "crypto") {
      const c = CRYPTO_CURRENCIES.find((x) => x.id === crypto)
      if (!c || wallet.trim().length < 10) {
        setError("Choose a currency and paste your wallet address.")
        return
      }
      details = `${c.symbol} · ${wallet.trim()}`
    }
    startSaving(async () => {
      const res = await updatePaymentMethod({ payoutMethod: type, payoutDetails: details })
      if (!res.success) {
        setError(res.error)
        return
      }
      toast.success("Payout method saved")
      onSaved()
      onOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[26px] border border-white/10 bg-[#0E0F17] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Payout method</DialogTitle>
          <DialogDescription>Where should we send your money? You can change this any time before a payout.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2">
          {(["paypal", "bank", "crypto"] as const).map((t) => {
            const meta = METHOD_META[t]
            const Icon = meta.icon
            return (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-[13px] font-semibold transition-[background-color,box-shadow] duration-150",
                  type === t ? "bg-oz-brand-soft text-oz-ink ring-2 ring-oz-brand" : "bg-oz-soft text-oz-ink/65 ring-1 ring-oz-ink/[0.06] hover:bg-oz-brand-soft",
                )}
              >
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", meta.tint)}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {meta.label}
              </button>
            )
          })}
        </div>

        {type === "paypal" && (
          <div className="space-y-1.5">
            <Label htmlFor="pm-paypal">PayPal email</Label>
            <Input id="pm-paypal" type="email" autoComplete="email" placeholder="you@example.com" value={paypal} onChange={(e) => setPaypal(e.target.value)} />
          </div>
        )}
        {type === "bank" && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pm-bank-name">Account holder</Label>
              <Input id="pm-bank-name" placeholder="Name on the account" value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pm-bank-acct">Account number</Label>
                <Input id="pm-bank-acct" inputMode="numeric" placeholder="Account number" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pm-bank-code">IFSC / SWIFT</Label>
                <Input id="pm-bank-code" placeholder="Bank code" value={bankCode} onChange={(e) => setBankCode(e.target.value)} />
              </div>
            </div>
          </div>
        )}
        {type === "crypto" && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto rounded-2xl bg-oz-soft p-1.5 ring-1 ring-oz-ink/[0.06]">
                {CRYPTO_CURRENCIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCrypto(c.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors",
                      crypto === c.id ? "bg-oz-surface font-semibold ring-2 ring-oz-brand" : "hover:bg-oz-surface",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.logo} alt="" className="h-6 w-6 rounded-full object-contain" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                    <span className="truncate">
                      {c.name} <span className="text-oz-ink/45">{c.symbol}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pm-wallet">Wallet address</Label>
              <Input id="pm-wallet" autoComplete="off" placeholder="Paste your wallet address" value={wallet} onChange={(e) => setWallet(e.target.value)} />
            </div>
          </div>
        )}

        {error && <p className="rounded-xl bg-oz-bad-soft px-3.5 py-2.5 text-[13.5px] font-medium text-oz-bad">{error}</p>}

        <Button onClick={save} disabled={saving} size="lg" variant="bright" className="w-full rounded-full font-semibold">
          {saving && <Loader2 className="animate-spin" />}
          Save payout method
        </Button>
      </DialogContent>
    </Dialog>
  )
}

function RequestDialog({
  open,
  onOpenChange,
  data,
  onDone,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  data: PaymentSummary
  onDone: () => void
}) {
  const [amount, setAmount] = useState(String(Math.floor(data.available * 100) / 100))
  const [error, setError] = useState<string | null>(null)
  const [busy, start] = useTransition()
  const value = Number(amount)

  const submit = () => {
    setError(null)
    if (!Number.isFinite(value) || value < data.minimum) return setError(`The minimum payout is ${money(data.minimum)}.`)
    if (value > data.available) return setError(`You can withdraw up to ${money(data.available)}.`)
    start(async () => {
      const res = await requestPayout(value)
      if (!res.success) return setError(res.error)
      toast.success(`Payout of ${money(value)} requested`, { description: "We'll email you when it's paid." })
      onDone()
      onOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[26px] border border-white/10 bg-[#0E0F17] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request a payout</DialogTitle>
          <DialogDescription>
            Sent to your {METHOD_META[data.method?.type || "paypal"]?.label || "payout method"} on {data.payoutTerms} terms.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-2xl bg-oz-soft p-4 ring-1 ring-oz-ink/[0.06]">
          <Label htmlFor="payout-amount">Amount (USD)</Label>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[22px] font-semibold text-oz-ink/40">$</span>
            <Input
              id="payout-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
              className="h-14 bg-oz-surface pl-9 text-[24px] font-semibold tabular-nums md:text-[24px]"
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[12.5px] text-oz-muted">
            <span>Available {money(data.available)}</span>
            <button type="button" className="font-semibold text-oz-brand-ink" onClick={() => setAmount(String(Math.floor(data.available * 100) / 100))}>
              Withdraw all
            </button>
          </div>
        </div>
        <p className="text-[13px] text-oz-muted">
          Payout to <span className="font-medium text-oz-ink">{data.method?.details}</span>
        </p>
        {error && <p className="rounded-xl bg-oz-bad-soft px-3.5 py-2.5 text-[13.5px] font-medium text-oz-bad">{error}</p>}
        <Button size="lg" variant="bright" className="w-full rounded-full font-semibold" onClick={submit} disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          Request {Number.isFinite(value) && value > 0 ? money(value) : "payout"}
        </Button>
      </DialogContent>
    </Dialog>
  )
}

export function PaymentGateway({ initial }: { initial?: PaymentSummary }) {
  const { data, mutate, isLoading } = useSWR<PaymentSummary>("/api/publisher/payment-data", fetcher, {
    fallbackData: initial,
    revalidateOnFocus: false,
  })
  const [methodOpen, setMethodOpen] = useState(false)
  const [requestOpen, setRequestOpen] = useState(false)

  if (!data) {
    return isLoading ? (
      <div className="h-72 animate-pulse rounded-[28px] bg-white/[0.04]" />
    ) : (
      <EmptyNote title="We couldn't load your payments" text="Please refresh the page in a moment." />
    )
  }

  const progress = Math.max(3, Math.min(100, (data.available / data.minimum) * 100))
  const canRequest = data.available >= data.minimum && !!data.method
  const meta = METHOD_META[data.method?.type || ""]
  const MethodIcon = meta?.icon || Wallet

  const downloadStatement = () => {
    const lines = [
      "OFFERZORO EARNINGS STATEMENT",
      "",
      `Publisher: ${data.visibleAffId || "—"}`,
      `Issued: ${formatLocal(new Date(), "date")}`,
      "",
      `Available to withdraw: ${money(data.available)}`,
      `In review: ${money(data.pending)}`,
      `Approved all time: ${money(data.lifetime)}`,
      `Requested: ${money(data.requested)}`,
      `Paid out: ${money(data.paidOut)}`,
      "",
      "Payouts",
      ...(data.payouts.length
        ? data.payouts.map((p) => `${formatLocal(p.createdAt, "date")}  ${money(p.amount)}  ${PAYOUT_STATUS[p.status]?.label || p.status}${p.transactionId ? `  ${p.transactionId}` : ""}`)
        : ["No payouts yet"]),
    ]
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `offerzoro-statement-${new Date().toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <ScreenHeader
        title="Wallet"
        subtitle="Your balance, where payouts go, and every payout you've requested."
        actions={
          <Button variant="frost" className="h-10 rounded-full px-4" onClick={downloadStatement}>
            <Download /> Statement
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        {/* Wallet card */}
        <div className="lg:col-span-7">
          <section
            aria-label="Available balance"
            className="relative isolate overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#3B22C8_0%,#6A4BFF_38%,#2A2E8F_70%,#0E5A7A_100%)] p-6 text-white shadow-[0_40px_80px_-40px_rgba(124,92,255,0.9),inset_0_1px_0_rgba(255,255,255,0.25)] sm:p-8"
          >
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.28),transparent)]" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(95,212,255,0.35),transparent)]" />
            <div aria-hidden="true" className="mn-grain opacity-[0.08]" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-11 items-center justify-center rounded-lg bg-[linear-gradient(135deg,#F7E7B4,#C9A55B)] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
                  <span className="h-5 w-7 rounded-[4px] border border-[#8A6A2B]/40" />
                </span>
                <span className="text-[13px] font-semibold tracking-[0.02em] text-white/85">OfferZoro Wallet</span>
              </div>
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] font-semibold text-white/90 backdrop-blur">{data.payoutTerms}</span>
            </div>
            <p className="relative mt-8 text-[13px] text-white/70">Available to withdraw</p>
            <p className="relative mt-1 font-display text-[44px] font-semibold leading-none tracking-[-0.045em] tabular-nums sm:text-[58px]">{money(data.available)}</p>
            <div className="relative mt-8 flex items-end justify-between gap-3 text-[12.5px] text-white/70">
              <span className="font-mono tracking-[0.12em]">PUBLISHER {data.visibleAffId || "—"}</span>
              <span className="text-right">
                {meta ? (
                  <>
                    <span className="block text-white/55">Paid to</span>
                    <span className="font-semibold text-white">{meta.label}</span>
                  </>
                ) : (
                  "No payout method yet"
                )}
              </span>
            </div>
          </section>

          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#8C70FF,#5FD4FF)]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-white/55">
              {data.available >= data.minimum
                ? `You've passed the ${money(data.minimum)} minimum.`
                : `${money(data.minimum - data.available)} more to reach the ${money(data.minimum)} payout minimum.`}
            </p>
          </div>
          <Button
            variant="bright"
            onClick={() => (data.method ? setRequestOpen(true) : setMethodOpen(true))}
            disabled={!!data.method && data.available < data.minimum}
            className="mt-4 h-12 w-full rounded-full text-[15px] font-semibold disabled:opacity-40"
          >
            {data.method ? (
              <>
                <ArrowUpRight /> Request payout
              </>
            ) : (
              <>
                <Plus /> Add a payout method
              </>
            )}
          </Button>
        </div>

        <div className="grid content-start gap-4 lg:col-span-5 lg:gap-5">
          <Surface className="p-5 sm:p-6">
            <CardLabel>Balances</CardLabel>
            <dl className="mt-3 divide-y divide-white/[0.06]">
              {[
                { label: "In review", value: data.pending, note: "pending conversions", tone: "text-[#F6C454]" },
                { label: "Requested", value: data.requested, note: "waiting to be paid", tone: data.requested > 0 ? "text-[#F6C454]" : "text-white" },
                { label: "Paid out", value: data.paidOut, note: "sent to you", tone: data.paidOut > 0 ? "text-[#3DDC97]" : "text-white" },
                { label: "Approved all time", value: data.lifetime, note: "everything approved", tone: "text-white" },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <dt className="text-[14px] text-white/80">{r.label}</dt>
                    <dd className="text-[12px] text-white/40">{r.note}</dd>
                  </div>
                  <dd className={cn("font-display text-[18px] font-semibold tracking-[-0.03em] tabular-nums", r.tone)}>{money(r.value)}</dd>
                </div>
              ))}
            </dl>
          </Surface>

          <Surface className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <CardLabel>Payout method</CardLabel>
              {data.method && (
                <button type="button" onClick={() => setMethodOpen(true)} className="rounded-full px-2.5 py-1 text-[13px] font-medium text-[#C2B6FF] hover:bg-white/[0.05] hover:text-white">
                  Change
                </button>
              )}
            </div>
            {data.method ? (
              <div className="mt-3 flex items-center gap-3">
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", meta?.tint || "bg-oz-brand-soft text-oz-brand-ink")}>
                  <MethodIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold text-white">{meta?.label || data.method.type}</p>
                  <p className="truncate text-[13px] text-white/50">{data.method.details}</p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setMethodOpen(true)}
                className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-[#F6C454]/35 bg-[#F59E0B]/[0.06] p-3.5 text-left transition-colors hover:bg-[#F59E0B]/[0.1]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B]/15 text-[#F6C454]">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-[13.5px] text-white/75">Add PayPal, a bank account or a crypto wallet so we know where to send your money.</span>
              </button>
            )}
          </Surface>
        </div>
      </div>

      {/* How payouts work */}
      <Surface className="p-5 sm:p-6">
        <CardLabel>How payouts work</CardLabel>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {[
            ["Conversions are reviewed", "New earnings show as “in review” until they're approved."],
            ["Approved money becomes available", `Request it once you have ${money(data.minimum)} or more.`],
            ["We pay on " + data.payoutTerms, "You'll get an email as soon as the payment is sent."],
          ].map(([t, d], i) => (
            <li key={t} className="relative flex gap-3 sm:block">
              <span className="mn-outline-num font-display text-[30px] font-semibold leading-none">{String(i + 1).padStart(2, "0")}</span>
              <span className="sm:mt-3 sm:block">
                <span className="block text-[14.5px] font-semibold text-white">{t}</span>
                <span className="mt-0.5 block text-[13px] leading-relaxed text-white/50">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </Surface>

      {/* History */}
      <section aria-label="Payout history">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <CardLabel>History</CardLabel>
            <p className="mt-1.5 text-[16px] font-semibold tracking-[-0.015em] text-white">Payouts</p>
          </div>
          {data.payouts.length > 0 && (
            <span className="text-[13px] text-white/40">
              {data.payouts.length} payout{data.payouts.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
        {data.payouts.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-white/10">
            <EmptyNote
              icon={Clock3}
              title="No payouts yet"
              text={`Once you reach ${money(data.minimum)} in approved earnings, request a payout and it shows up here.`}
            />
          </div>
        ) : (
          <ul className="overflow-hidden rounded-[22px] border border-white/[0.07] bg-[linear-gradient(180deg,rgba(255,255,255,0.035),rgba(255,255,255,0.012))]">
            {data.payouts.map((p, i) => {
              const st = PAYOUT_STATUS[p.status] || { label: p.status, variant: "default" as const }
              const done = p.status === "completed" || p.status === "paid"
              return (
                <li key={p.id} className={cn("flex items-center gap-3 px-4 py-3.5 sm:px-5", i > 0 && "border-t border-white/[0.06]")}>
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", done ? "bg-[#10B981]/15 text-[#3DDC97]" : "bg-[#7C5CFF]/15 text-[#C2B6FF]")}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14.5px] font-medium text-white">
                      Payout #{p.id} <span className="font-normal text-white/45">· {METHOD_META[p.method]?.label || p.method}</span>
                    </p>
                    <p className="truncate text-[12.5px] text-white/45">
                      Requested <LocalTime value={p.createdAt} />
                      {p.processedAt && (
                        <>
                          {" "}
                          · {done ? "paid" : "updated"} <LocalTime value={p.processedAt} />
                        </>
                      )}
                      {p.transactionId ? ` · ${p.transactionId}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn("text-[15px] font-semibold tabular-nums text-white", p.status === "rejected" && "text-white/35 line-through")}>{money(p.amount)}</span>
                    <StatusChip status={st.label} />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <MethodDialog key={data.method?.details || "none"} open={methodOpen} onOpenChange={setMethodOpen} current={data.method} onSaved={() => mutate()} />
      {requestOpen && <RequestDialog open={requestOpen} onOpenChange={setRequestOpen} data={data} onDone={() => mutate()} />}
    </div>
  )
}
