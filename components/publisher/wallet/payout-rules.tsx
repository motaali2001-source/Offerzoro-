"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { Building2, Check, Coins, Loader2, Plus, Smartphone, Trash2, Wallet } from "lucide-react"
import { toast } from "sonner"
import { Switch } from "@/components/ui/switch"
import { Surface, SurfaceHead } from "@/components/publisher/studio"
import { makeMethodDefault, removeSavedMethod, savePayoutRules, setPaymentEmails } from "@/app/actions/publisher-wallet"
import type { MethodKey } from "@/lib/payouts/config"
import type { SavedMethod } from "@/lib/payouts/publisher"
import { cn } from "@/lib/utils"

/*
 * The publisher's own payout rules (automatic payouts on or off, the
 * smallest amount to send, payment emails) and the payout methods they keep
 * on file, in the Midnight look.
 */

const ICONS: Record<MethodKey, typeof Wallet> = { paypal: Wallet, upi: Smartphone, bank: Building2, usdt: Coins }
const whole = (v: number) => `$${v.toLocaleString("en-US", { maximumFractionDigits: v % 1 ? 2 : 0, minimumFractionDigits: v % 1 ? 2 : 0 })}`

function Saved({ n, busy }: { n: number; busy: boolean }) {
  return (
    <span aria-live="polite" className="flex h-6 items-center">
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-white/40" />
      ) : n > 0 ? (
        <span key={n} className="portal-enter inline-flex items-center gap-1 rounded-full bg-[#3DDC97]/12 px-2 py-0.5 text-[11.5px] font-medium text-[#3DDC97]">
          <Check className="h-3 w-3" strokeWidth={3} /> Saved
        </span>
      ) : null}
    </span>
  )
}

export function PayoutRules({
  autoPayout,
  minimum,
  floor,
  floorNote,
  schedule,
  emails,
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
    <Surface id="payout-settings" className="scroll-mt-24 p-5 sm:p-6">
      <SurfaceHead label="Your payout rules" title="When we send your money" action={<Saved n={saved} busy={busy} />} />

      <div className="mt-5 flex items-start justify-between gap-4">
        <span>
          <span className="block text-[14px] font-medium text-white">Automatic payouts</span>
          <span className="mt-0.5 block text-[12.5px] leading-snug text-white/50">
            {auto ? `${schedule}, once you reach your amount` : "Off. Use Withdraw now whenever you like."}
          </span>
        </span>
        <Switch
          checked={auto}
          onCheckedChange={(v) => {
            setAuto(v)
            saveRules({ auto: v, min })
          }}
          aria-label="Automatic payouts"
          className="mt-0.5"
        />
      </div>

      <div className={cn("mt-5 transition-opacity", !auto && "pointer-events-none opacity-40")} aria-disabled={!auto}>
        <div className="flex items-baseline justify-between gap-3">
          <span id="payout-minimum-label" className="text-[13.5px] text-white/70">
            Pay me once I have at least
          </span>
          <span className="font-display text-[19px] font-semibold tracking-[-0.03em] tabular-nums text-white">{whole(min)}</span>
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
          className="relative mt-3 flex h-6 w-full touch-none select-none items-center"
        >
          <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-white/[0.08]">
            <SliderPrimitive.Range className="absolute h-full rounded-full bg-[linear-gradient(90deg,#7C5CFF,#A090FF)]" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb
            aria-label="Smallest payout"
            className="block h-5 w-5 rounded-full bg-white shadow-[0_0_0_4px_rgba(124,92,255,0.25),0_4px_12px_rgba(0,0,0,0.5)] outline-none transition-transform focus-visible:shadow-[0_0_0_5px_rgba(124,92,255,0.55)] active:scale-110"
          />
        </SliderPrimitive.Root>
        <div className="mt-1 flex justify-between text-[12px] tabular-nums text-white/40">
          <span>{floorNote}</span>
          <span>{whole(top)}</span>
        </div>
      </div>

      <div className="mt-5 flex items-start justify-between gap-4 border-t border-white/[0.06] pt-4">
        <span>
          <span className="block text-[14px] font-medium text-white">Payment emails</span>
          <span className="mt-0.5 block text-[12.5px] leading-snug text-white/50">An email each time we send you money</span>
        </span>
        <Switch checked={mail} onCheckedChange={saveEmails} aria-label="Payment emails" className="mt-0.5" />
      </div>
    </Surface>
  )
}

export function SavedMethods({ methods, waiting }: { methods: SavedMethod[]; waiting: boolean }) {
  return (
    <Surface className="overflow-hidden">
      <div className="px-5 pt-5 sm:px-6">
        <SurfaceHead label="Saved methods" title={methods.length > 1 ? "Pick where payouts go" : "Keep more than one method"} />
        <p className="mt-1.5 text-[13px] text-white/50">Every method you confirm stays here, so you can switch the default without typing the details again.</p>
      </div>
      {methods.length > 0 && (
        <ul className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {methods.map((m) => (
            <MethodRow key={m.id ?? `default-${m.key}`} m={m} waiting={waiting && m.isDefault} />
          ))}
        </ul>
      )}
      <div className={cn("px-5 py-3.5 sm:px-6", methods.length > 0 && "border-t border-white/[0.06]")}>
        <Link href="#payout-method" className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#C2B6FF] hover:text-white">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7C5CFF]/20">
            <Plus className="h-3.5 w-3.5" />
          </span>
          Add a payout method
        </Link>
      </div>
    </Surface>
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
    <li className={cn("px-5 py-3.5 sm:px-6", m.isDefault && "bg-[#7C5CFF]/[0.07]")}>
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-white/70">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[14px] font-medium text-white">
            {m.label}
            {m.isDefault && <span className="rounded-full bg-[#7C5CFF]/20 px-2 py-px text-[11px] font-semibold text-[#C2B6FF]">Default</span>}
          </span>
          <span className="block truncate text-[12.5px] text-white/45">{m.destination}</span>
        </span>
        {m.isDefault ? null : !m.enabled ? (
          <span className="shrink-0 text-[12.5px] text-white/40">Not available now</span>
        ) : (
          <span className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setAsk(ask === "default" ? null : "default")}
              aria-expanded={ask === "default"}
              className="rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[#C2B6FF] transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              Make default
            </button>
            <button
              type="button"
              onClick={() => setAsk(ask === "remove" ? null : "remove")}
              aria-expanded={ask === "remove"}
              aria-label={`Remove ${m.label} ${m.destination}`}
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-[#EF4444]/10 hover:text-[#FF8080]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </span>
        )}
      </div>
      {waiting && <p className="ml-12 mt-1.5 inline-block rounded-full bg-[#F6C454]/15 px-2 py-0.5 text-[11.5px] font-medium text-[#F6C454]">New details: 24-hour security wait</p>}
      {ask && (
        <div className="portal-enter ml-12 mt-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
          <p className="text-[13.5px] leading-snug text-white/75">
            {ask === "default"
              ? `Send your payouts to ${m.label} ${m.destination}? For your safety, money goes there after a 24-hour wait.`
              : `Remove ${m.label} ${m.destination} from your saved methods?`}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setAsk(null)} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-white/60 hover:bg-white/[0.06] hover:text-white">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(ask)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold disabled:opacity-60",
                ask === "remove" ? "bg-[#EF4444] text-white hover:bg-[#EF4444]/90" : "bg-white text-[#07080C] hover:bg-white/90",
              )}
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {ask === "default" ? "Make default" : "Remove"}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
