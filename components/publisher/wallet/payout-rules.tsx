"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { Building2, Check, Coins, Loader2, Plus, ShieldCheck, Smartphone, Trash2, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Switch } from "@/components/ui/switch"
import { makeMethodDefault, removeSavedMethod, savePayoutRules, setPaymentEmails } from "@/app/actions/publisher-wallet"
import type { MethodKey } from "@/lib/payouts/config"
import type { SavedMethod } from "@/lib/payouts/publisher"
import { cn } from "@/lib/utils"

/*
 * "How you get paid": the publisher's own payout rules (automatic payouts
 * on or off, the smallest amount to send), payment emails, and the payout
 * methods they keep on file with one as the default.
 */

const ICONS: Record<MethodKey, typeof Wallet> = { paypal: Wallet, upi: Smartphone, bank: Building2, usdt: Coins }
const whole = (v: number) => `$${v.toLocaleString("en-US", { maximumFractionDigits: v % 1 ? 2 : 0, minimumFractionDigits: v % 1 ? 2 : 0 })}`

const SMALL_CTA =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[image:var(--pz-cta-grad)] px-4 text-[14px] font-semibold text-[var(--pz-on-cta)] shadow-[inset_0_1px_0_var(--pz-cta-edge)] transition-transform active:scale-[0.97] disabled:opacity-60"

export function PayoutRules({
  autoPayout,
  minimum,
  floor,
  floorNote,
  schedule,
  emails,
  methods,
  waiting,
}: {
  autoPayout: boolean
  /** The publisher's own minimum, or null for the platform's. */
  minimum: number | null
  /** The lowest minimum allowed (the platform's, or the method's when higher). */
  floor: number
  floorNote: string
  /** "Every 28th of the month" */
  schedule: string
  emails: boolean
  methods: SavedMethod[]
  /** The default method's new details are in the 24-hour wait. */
  waiting: boolean
}) {
  const router = useRouter()
  const [auto, setAuto] = useState(autoPayout)
  const [min, setMin] = useState(Math.max(floor, minimum ?? floor))
  const [mail, setMail] = useState(emails)
  const [saved, setSaved] = useState(0)
  const [busy, start] = useTransition()
  const top = Math.max(1000, Math.ceil(Math.max(min, floor * 2) / 100) * 100)

  const done = () => {
    setSaved((n) => n + 1)
    router.refresh()
  }
  const saveRules = (next: { auto: boolean; min: number }) =>
    start(async () => {
      const res = await savePayoutRules({ autoPayout: next.auto, minimum: next.min <= floor ? null : next.min })
      if ("error" in res) {
        toast.error(res.error)
        setAuto(autoPayout)
        return
      }
      done()
    })
  const saveEmails = (on: boolean) => {
    setMail(on)
    start(async () => {
      const res = await setPaymentEmails(on)
      if ("error" in res) {
        toast.error(res.error)
        setMail(!on)
        return
      }
      done()
    })
  }

  return (
    <section id="payout-settings" aria-labelledby="payout-settings-title" className="pz-card scroll-mt-28 rounded-[24px] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="payout-settings-title" className="text-[20px] font-semibold leading-tight text-oz-ink">
            How you get paid
          </h2>
          <p className="mt-1 text-[14.5px] text-oz-muted">Your own rules for payouts</p>
        </div>
        <span aria-live="polite" className="flex h-7 items-center">
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin text-oz-faint" />
          ) : saved > 0 ? (
            <span key={saved} className="pz-pop inline-flex items-center gap-1 rounded-full bg-oz-good/12 px-2.5 py-1 text-[13px] font-semibold text-oz-good">
              <Check className="h-3.5 w-3.5" strokeWidth={3} /> Saved
            </span>
          ) : null}
        </span>
      </div>

      <div className="mt-5 flex items-start justify-between gap-4">
        <span>
          <span className="block text-[15.5px] font-semibold text-oz-ink">Automatic payouts</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-oz-muted">
            {auto ? `${schedule}, once you reach your amount` : "Off. Use Withdraw whenever you like."}
          </span>
        </span>
        <Switch
          checked={auto}
          onCheckedChange={(v) => {
            setAuto(v)
            saveRules({ auto: v, min })
          }}
          aria-label="Automatic payouts"
          className="mt-0.5 h-7 w-12 [&>span]:size-6"
        />
      </div>

      <div className={cn("mt-5 transition-opacity", !auto && "pointer-events-none opacity-45")} aria-disabled={!auto}>
        <div className="flex items-baseline justify-between gap-3">
          <span id="payout-minimum-label" className="text-[14.5px] text-oz-body">
            Pay me once I have at least
          </span>
          <span className="num text-[20px] font-semibold text-oz-ink">{whole(min)}</span>
        </div>
        <SliderPrimitive.Root
          value={[min]}
          min={floor}
          max={top}
          step={10}
          disabled={!auto}
          onValueChange={([v]) => setMin(v)}
          onValueCommit={([v]) => saveRules({ auto, min: v })}
          aria-labelledby="payout-minimum-label"
          className="relative mt-3 flex h-7 w-full touch-none select-none items-center"
        >
          <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-oz-ink/[0.1]">
            <SliderPrimitive.Range className="absolute h-full rounded-full bg-[var(--pz-bar)]" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb
            aria-label="Smallest payout"
            className="block h-6 w-6 rounded-full bg-oz-ink shadow-[0_2px_10px_rgba(0,0,0,0.35)] ring-4 ring-[var(--pz-card-a)] outline-none transition-transform focus-visible:ring-pz/50 active:scale-110"
          />
        </SliderPrimitive.Root>
        <div className="num mt-1 flex justify-between text-[13px] text-oz-faint">
          <span>{floorNote}</span>
          <span>{whole(top)}</span>
        </div>
      </div>

      <div className="mt-5 border-t border-oz-ink/[0.07] pt-1">
        <ul className="divide-y divide-oz-ink/[0.06]">
          {methods.map((m) => (
            <MethodRow key={m.id ?? `default-${m.key}`} m={m} waiting={waiting && m.isDefault} />
          ))}
        </ul>
        <Link
          href="/publisher/payments?tab=method"
          className="mt-1 inline-flex h-10 items-center gap-2 rounded-full pr-3 text-[15px] font-semibold text-pz-text transition-colors hover:text-oz-ink"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pz/15">
            <Plus className="h-4 w-4" />
          </span>
          {methods.length ? "Add a payout method" : "Add where we send your money"}
        </Link>
      </div>

      <div className="mt-3 flex items-start justify-between gap-4 border-t border-oz-ink/[0.07] pt-4">
        <span>
          <span className="block text-[15.5px] font-semibold text-oz-ink">Payment emails</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-oz-muted">An email each time we send you money</span>
        </span>
        <Switch checked={mail} onCheckedChange={saveEmails} aria-label="Payment emails" className="mt-0.5 h-7 w-12 [&>span]:size-6" />
      </div>

      <p className="mt-5 flex items-start gap-2.5 text-[13.5px] leading-snug text-oz-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-oz-good" />
        For your safety, new payout details need a code from your email and wait 24 hours before money is sent to them.
      </p>
    </section>
  )
}

function MethodRow({ m, waiting }: { m: SavedMethod; waiting: boolean }) {
  const router = useRouter()
  const [ask, setAsk] = useState<null | "default" | "remove">(null)
  const [busy, start] = useTransition()
  const Icon = ICONS[m.key]
  const run = (what: "default" | "remove") =>
    start(async () => {
      if (m.id == null) return
      const res = what === "default" ? await makeMethodDefault(m.id) : await removeSavedMethod(m.id)
      if ("error" in res) {
        toast.error(res.error)
        return
      }
      toast.success(what === "default" ? `${m.label} is your default now. Payouts go there after a 24-hour safety wait.` : `${m.label} removed`)
      setAsk(null)
      router.refresh()
    })

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", m.isDefault ? "bg-pz/15 text-pz-text" : "bg-oz-ink/[0.06] text-oz-body")}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-oz-ink">{m.label}</span>
          <span className="block truncate text-[14px] text-oz-muted">{m.destination}</span>
        </span>
        {m.isDefault ? (
          <span className="shrink-0 rounded-full bg-oz-good/15 px-2.5 py-0.5 text-[13px] font-semibold text-oz-good">Default</span>
        ) : !m.enabled ? (
          <span className="shrink-0 text-[13.5px] text-oz-faint">Not available now</span>
        ) : (
          <span className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setAsk(ask === "default" ? null : "default")}
              aria-expanded={ask === "default"}
              className="h-9 rounded-full px-3 text-[14px] font-semibold text-oz-body transition-colors hover:bg-oz-ink/[0.06] hover:text-oz-ink"
            >
              Make default
            </button>
            <button
              type="button"
              onClick={() => setAsk(ask === "remove" ? null : "remove")}
              aria-expanded={ask === "remove"}
              aria-label={`Remove ${m.label} ${m.destination}`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-oz-faint transition-colors hover:bg-oz-bad/10 hover:text-oz-bad"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </span>
        )}
      </div>
      {waiting && <p className="ml-[52px] mt-1.5 inline-block rounded-full bg-oz-warn/15 px-2.5 py-0.5 text-[13px] font-medium text-oz-warn">New details: 24-hour security wait</p>}
      {ask && (
        <div className="pz-row-in ml-[52px] mt-3 rounded-2xl bg-oz-ink/[0.04] p-3.5 ring-1 ring-inset ring-oz-ink/[0.06]">
          <p className="text-[14.5px] leading-snug text-oz-body">
            {ask === "default"
              ? `Send your payouts to ${m.label} ${m.destination}? For your safety, money goes there after a 24-hour wait.`
              : `Remove ${m.label} ${m.destination} from your saved methods?`}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setAsk(null)} className="h-9 rounded-full px-3.5 text-[14px] font-semibold text-oz-muted hover:bg-oz-ink/[0.06] hover:text-oz-ink">
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={() => run(ask)} className={cn(SMALL_CTA, ask === "remove" && "bg-none bg-oz-bad text-white shadow-none")}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {ask === "default" ? "Make default" : "Remove"}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
