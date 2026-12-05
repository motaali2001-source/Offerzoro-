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
import { HeroStat, HeroStats, Panel, EmptyState } from "@/components/shared/ui-kit"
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
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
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

        <Button onClick={save} disabled={saving} size="lg" className="w-full">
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
      <DialogContent className="sm:max-w-md">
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
        <Button size="lg" className="w-full" onClick={submit} disabled={busy}>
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
      <div className="portal-glow h-72 animate-pulse rounded-2xl bg-[#0F1222]" />
    ) : (
      <EmptyState title="We couldn't load your payments" description="Please refresh the page in a moment." />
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
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Wallet */}
        <section className="portal-glow relative isolate overflow-hidden rounded-2xl bg-[#0F1222] px-5 py-6 text-white shadow-[0_30px_60px_-40px_rgba(28,20,66,0.8)] sm:px-8 sm:py-8">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1 text-[12px] font-semibold text-white/70 ring-1 ring-inset ring-white/10">
              <WalletCards className="h-3.5 w-3.5 text-[#D3CBFF]" /> Payments
            </span>
            <span className="rounded-full bg-white/[0.07] px-3 py-1 text-[12px] font-semibold text-white/70 ring-1 ring-inset ring-white/10">{data.payoutTerms}</span>
          </div>
          <p className="mt-5 text-[13px] font-medium text-white/55">Available to withdraw</p>
          <p className="mt-1 text-[48px] font-semibold leading-none tracking-[-0.05em] tabular-nums sm:text-[62px]">{money(data.available)}</p>

          <div className="mt-5">
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#8F74FF] to-oz-brand-hover" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-[12.5px] text-white/55">
              {data.available >= data.minimum
                ? `You've passed the ${money(data.minimum)} minimum.`
                : `${money(data.minimum - data.available)} more to reach the ${money(data.minimum)} payout minimum.`}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              onClick={() => (data.method ? setRequestOpen(true) : setMethodOpen(true))}
              disabled={data.available < data.minimum}
              className="disabled:opacity-40"
            >
              <ArrowUpRight /> {data.method ? "Request payout" : "Add method to withdraw"}
            </Button>
            <Button variant="glass" onClick={downloadStatement}>
              <Download /> Statement
            </Button>
          </div>

          <HeroStats className="mt-6">
            <HeroStat label="In review" value={money(data.pending)} hint="Pending conversions" />
            <HeroStat label="Requested" value={money(data.requested)} hint="Waiting to be paid" tone={data.requested > 0 ? "warn" : undefined} />
            <HeroStat label="Paid out" value={money(data.paidOut)} tone={data.paidOut > 0 ? "good" : undefined} />
            <HeroStat label="Approved all time" value={money(data.lifetime)} />
          </HeroStats>
        </section>

        <div className="grid content-start gap-5">
          <Panel title="Payout method" description="Where your payouts are sent">
            {data.method ? (
              <div className="flex items-center gap-3 rounded-2xl bg-oz-soft p-3 ring-1 ring-oz-ink/[0.06]">
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", meta?.tint || "bg-oz-brand-soft text-oz-brand-ink")}>
                  <MethodIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold">{meta?.label || data.method.type}</p>
                  <p className="truncate text-[13px] text-oz-muted">{data.method.details}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setMethodOpen(true)}>
                  Change
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-oz-warn-soft p-3.5 ring-1 ring-oz-warn-line/70">
                <p className="text-[13.5px] font-medium text-oz-warn">Add a payout method so we know where to send your money.</p>
                <Button size="sm" onClick={() => setMethodOpen(true)}>
                  <Plus /> Add
                </Button>
              </div>
            )}
          </Panel>

          <Panel title="How payouts work">
            <ol className="space-y-3 text-[13.5px]">
              {[
                ["Conversions are reviewed", "New earnings show as “in review” until they're approved."],
                ["Approved money becomes available", `Request it once you have ${money(data.minimum)} or more.`],
                ["We pay on " + data.payoutTerms, "You'll get an email as soon as the payment is sent."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-oz-ink text-[11px] font-bold text-oz-on-ink">{i + 1}</span>
                  <span>
                    <span className="block font-semibold">{t}</span>
                    <span className="text-oz-muted">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      <Panel
        title="Payout history"
        description={data.payouts.length ? `${data.payouts.length} payout${data.payouts.length === 1 ? "" : "s"}` : undefined}
        icon={ReceiptText}
        bodyClassName="px-2.5 sm:px-3"
      >
        {data.payouts.length === 0 ? (
          <EmptyState
            icon={Clock3}
            title="No payouts yet"
            description={`Once you reach ${money(data.minimum)} in approved earnings, request a payout and it will show up here.`}
          />
        ) : (
          <ul className="divide-y divide-oz-ink/[0.05]">
            {data.payouts.map((p) => {
              const st = PAYOUT_STATUS[p.status] || { label: p.status, variant: "default" as const }
              const done = p.status === "completed" || p.status === "paid"
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl px-2.5 py-3">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", done ? "bg-oz-good-soft text-oz-good" : "bg-oz-brand-soft text-oz-brand-ink")}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14.5px] font-semibold">
                      Payout #{p.id} <span className="font-normal text-oz-muted">· {METHOD_META[p.method]?.label || p.method}</span>
                    </p>
                    <p className="truncate text-[12.5px] text-oz-muted">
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
                    <span className={cn("text-[15px] font-semibold tabular-nums", p.status === "rejected" && "text-oz-ink/40 line-through")}>{money(p.amount)}</span>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      <MethodDialog key={data.method?.details || "none"} open={methodOpen} onOpenChange={setMethodOpen} current={data.method} onSaved={() => mutate()} />
      {requestOpen && <RequestDialog open={requestOpen} onOpenChange={setRequestOpen} data={data} onDone={() => mutate()} />}
    </div>
  )
}
