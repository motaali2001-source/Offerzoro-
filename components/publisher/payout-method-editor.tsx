"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Building2, Check, Coins, Loader2, Mail, ShieldCheck, Smartphone, Wallet } from "lucide-react"
import { confirmPayoutMethodChange, startPayoutMethodChange } from "@/app/actions/publisher-payments"
import { METHOD_INFO, type MethodKey } from "@/lib/payouts/config"
import type { WalletMethodOption } from "@/lib/payouts/publisher"
import { cn } from "@/lib/utils"

const ICONS: Record<MethodKey, typeof Wallet> = { paypal: Wallet, upi: Smartphone, bank: Building2, usdt: Coins }

const input =
  "h-11 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-[14.5px] text-white placeholder:text-white/30 outline-none transition focus:border-pz focus:ring-[3px] focus:ring-pz/20"

function feeText(m: WalletMethodOption) {
  if (!m.feeFixed && !m.feePercent) return "No fee"
  return [m.feeFixed ? `$${m.feeFixed}` : null, m.feePercent ? `${m.feePercent}%` : null].filter(Boolean).join(" + ") + " fee"
}

export function PayoutMethodEditor({
  methods,
  current,
  onDone,
}: {
  methods: WalletMethodOption[]
  current: { key: MethodKey; details: Record<string, string> } | null
  onDone?: () => void
}) {
  const router = useRouter()
  const usable = methods.filter((m) => m.key)
  const [method, setMethod] = useState<MethodKey>(current?.key && usable.some((m) => m.key === current.key) ? current.key : usable[0]?.key ?? "paypal")
  const [values, setValues] = useState<Record<string, string>>(current?.key === method ? current.details : {})
  const [step, setStep] = useState<"form" | "code">("form")
  const [sentTo, setSentTo] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, start] = useTransition()
  const info = METHOD_INFO[method]

  const pick = (k: MethodKey) => {
    setMethod(k)
    setValues(current?.key === k ? current.details : k === "usdt" ? { network: "TRC20 (Tron)" } : {})
    setError(null)
  }

  const finish = () => {
    toast.success("Payout method saved")
    setStep("form")
    setCode("")
    router.refresh()
    onDone?.()
  }

  if (step === "code") {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          setError(null)
          start(async () => {
            const res = await confirmPayoutMethodChange(code)
            if ("error" in res) return setError(res.error)
            finish()
          })
        }}
      >
        <div className="flex items-start gap-3 rounded-2xl border border-pz/25 bg-pz/[0.08] p-4">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-pz-soft" />
          <p className="text-[13.5px] leading-relaxed text-white/75">
            We emailed a 6-digit code to <b className="font-semibold text-white">{sentTo}</b>. Enter it to confirm your new {info.label} details.
          </p>
        </div>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          autoFocus
          className={cn(input, "text-center font-mono text-[22px] tracking-[0.5em]")}
        />
        {error && <p className="text-[13px] text-[#FF8080]">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={() => setStep("form")} className="h-11 flex-1 rounded-full border border-white/10 text-[14px] font-medium text-white/70 hover:bg-white/[0.05]">
            Back
          </button>
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-full bg-white text-[14px] font-semibold text-[#07080C] transition hover:bg-white/90 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Confirm
          </button>
        </div>
      </form>
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const res = await startPayoutMethodChange(method, values)
          if ("error" in res) return setError(res.error)
          if (res.needsCode) {
            setSentTo(res.email)
            setStep("code")
          } else finish()
        })
      }}
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {usable.map((m) => {
          const Icon = ICONS[m.key]
          const on = m.key === method
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => pick(m.key)}
              aria-pressed={on}
              className={cn(
                "relative rounded-2xl border p-3 text-left transition-all",
                on ? "border-pz bg-pz/[0.12] shadow-[0_0_0_1px_#F5C33B]" : "border-white/[0.08] bg-white/[0.03] hover:border-white/20",
              )}
            >
              {on && (
                <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-pz text-[#0A1A13]">
                  <Check className="h-3 w-3" />
                </span>
              )}
              <Icon className={cn("h-5 w-5", on ? "text-pz-soft" : "text-white/50")} />
              <span className="mt-2 block text-[14px] font-semibold text-white">{METHOD_INFO[m.key].short}</span>
              <span className="block text-[11.5px] text-white/45">
                Min ${m.minimum} · {feeText(m)}
              </span>
            </button>
          )
        })}
      </div>

      <p className="text-[13px] text-white/50">{info.blurb}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        {info.fields.map((f) => (
          <label key={f.key} className={cn("block space-y-1.5", info.fields.length === 1 && "sm:col-span-2")}>
            <span className="text-[12.5px] font-medium text-white/60">{f.label}</span>
            {f.options ? (
              <select value={values[f.key] ?? f.options[0]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} className={cn(input, "appearance-none")}>
                {f.options.map((o) => (
                  <option key={o} value={o} className="bg-[#0B1C15]">
                    {o}
                  </option>
                ))}
              </select>
            ) : (
              <input value={values[f.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} placeholder={f.placeholder} className={input} autoComplete="off" />
            )}
          </label>
        ))}
      </div>

      {error && <p className="text-[13px] text-[#FF8080]">{error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-[12.5px] text-white/45">
          <ShieldCheck className="h-3.5 w-3.5" /> We confirm changes by email. New details wait 24 hours before a payout uses them.
        </p>
        <button
          type="submit"
          disabled={busy}
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[14px] font-semibold text-[#07080C] transition hover:bg-white/90 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save {METHOD_INFO[method].short} details
        </button>
      </div>
    </form>
  )
}

export function MethodCard({
  methods,
  current,
  look = "row",
}: {
  methods: WalletMethodOption[]
  current: { key: MethodKey; label: string; destination: string; details: Record<string, string>; changedAt: string | null; waiting: boolean } | null
  /** "card": the method drawn as a payout card (Wallet page). */
  look?: "row" | "card"
}) {
  const [editing, setEditing] = useState(!current)
  const Icon = current ? ICONS[current.key] : Wallet
  // Until the page refreshes with the saved method, keep showing the editor.
  if (editing || !current) {
    const editor = <PayoutMethodEditor methods={methods} current={current} onDone={() => setEditing(false)} />
    return look === "card" ? <div className="rounded-[22px] bg-[#0B1C15] p-5 ring-1 ring-inset ring-white/[0.06] sm:p-6">{editor}</div> : editor
  }
  if (look === "card") {
    return (
      <div className="space-y-3">
        <div className="z-guilloche-gold relative flex aspect-[1.6/1] w-full max-w-[440px] flex-col justify-between overflow-hidden rounded-[24px] bg-[#0F3B2B] p-6 text-white shadow-[0_24px_50px_-24px_rgba(0,0,0,0.7)] ring-1 ring-inset ring-white/10 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <span className="text-[13px] font-medium text-white/65">OfferZoro payouts</span>
            <Icon className="h-6 w-6 text-[#F5C33B]" />
          </div>
          <span aria-hidden="true" className="h-9 w-12 rounded-[7px] bg-[linear-gradient(135deg,#F9DA86,#C9951A)] shadow-[inset_0_0_0_1px_rgba(10,26,19,0.2)]" />
          <div>
            <p className="truncate font-mono text-[16px] tracking-[0.06em] text-white/90 sm:text-[18px]">{current.destination}</p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <span className="font-display text-[34px] leading-none text-[#F5C33B]">{current.label}</span>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="h-10 rounded-full bg-white/10 px-4 text-[13.5px] font-semibold text-white transition hover:bg-white/20"
              >
                Change
              </button>
            </div>
          </div>
        </div>
        {current.waiting && (
          <span className="inline-block rounded-full bg-[#F6C454]/15 px-2.5 py-1 text-[12px] font-medium text-[#F6C454]">New details: 24-hour security wait</span>
        )}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#F5C33B,#C9951A)] text-white shadow-[0_10px_24px_-10px_rgba(245,195,59,0.8)]">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-white">{current.label}</span>
        <span className="block truncate font-mono text-[13px] text-white/55">{current.destination}</span>
        {current.waiting && <span className="mt-1 inline-block rounded-full bg-[#F6C454]/15 px-2 py-0.5 text-[11.5px] font-medium text-[#F6C454]">New details: 24-hour security wait</span>}
      </span>
      <button type="button" onClick={() => setEditing(true)} className="h-10 rounded-full border border-white/12 px-4 text-[13.5px] font-medium text-white/80 transition hover:bg-white/[0.06] hover:text-white">
        Change
      </button>
    </div>
  )
}
