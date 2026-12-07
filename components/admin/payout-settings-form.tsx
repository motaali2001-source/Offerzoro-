"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CalendarClock, Loader2, Save, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Panel } from "@/components/shared/ui-kit"
import { savePayoutSettingsAction } from "@/app/actions/payouts-admin"
import { METHOD_INFO, METHODS, nextRunDate, formatRunDate, scheduleLabel, WEEKDAYS, normalizeSettings, type PayoutSettings } from "@/lib/payouts/config"
import { cn } from "@/lib/utils"

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-[#5B3DF5]" : "bg-[#D3D7E1]")}
    >
      <span className={cn("absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-all", checked ? "left-[23px]" : "left-[3px]")} />
    </button>
  )
}

const numField = "h-9 w-24 text-right tabular-nums"

export function PayoutSettingsForm({ initial, canEdit }: { initial: PayoutSettings; canEdit: boolean }) {
  const router = useRouter()
  const [s, setS] = useState<PayoutSettings>(initial)
  const [busy, start] = useTransition()
  const preview = normalizeSettings(s)
  const set = (patch: Partial<PayoutSettings>) => setS((p) => ({ ...p, ...patch }))
  const setMethod = (k: (typeof METHODS)[number], patch: Partial<PayoutSettings["methods"]["paypal"]>) =>
    setS((p) => ({ ...p, methods: { ...p.methods, [k]: { ...p.methods[k], ...patch } } }))

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await savePayoutSettingsAction(s)
          if ("error" in res) return void toast.error(res.error)
          setS(res.settings)
          toast.success("Payout settings saved. Publishers see the new rules right away.")
          router.refresh()
        })
      }}
    >
      <Panel icon={CalendarClock} title="Schedule" description={`${scheduleLabel(preview)}, India time. Next payout run: ${formatRunDate(nextRunDate(preview))}.`}>
        <fieldset disabled={!canEdit} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F7F8FA] px-4 py-3">
            <span>
              <span className="block text-[14px] font-semibold text-[#0F1222]">Create payouts automatically</span>
              <span className="block text-[12.5px] text-[#5F6479]">On each payout day, everyone above the minimum gets a payout to send. Off = only when you press Run.</span>
            </span>
            <Switch checked={s.autoCreate} onChange={(v) => set({ autoCreate: v })} label="Create payouts automatically" />
          </div>

          <div className="space-y-2">
            <p className="text-[13px] font-medium text-[#3D4152]">How often</p>
            <div className="inline-flex rounded-lg border border-[#E4E7EE] bg-white p-0.5">
              {(["monthly", "weekly"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => set({ frequency: f })}
                  className={cn("rounded-md px-3.5 py-1.5 text-[13px] font-medium", s.frequency === f ? "bg-[#0F1222] text-white" : "text-[#3D4152] hover:bg-[#F7F8FA]")}
                >
                  {f === "monthly" ? "Days of the month" : "Weekly"}
                </button>
              ))}
            </div>
          </div>

          {s.frequency === "monthly" ? (
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-[#3D4152]">Payout days (pick one or more)</p>
              <div className="grid grid-cols-7 gap-1.5 sm:max-w-[420px]">
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
                  const on = s.monthDays.includes(d)
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        const next = on ? s.monthDays.filter((x) => x !== d) : [...s.monthDays, d]
                        if (next.length) set({ monthDays: next.sort((a, b) => a - b) })
                      }}
                      className={cn(
                        "h-9 rounded-lg text-[13px] font-medium tabular-nums transition-colors",
                        on ? "bg-[#5B3DF5] text-white" : "border border-[#E4E7EE] bg-white text-[#3D4152] hover:bg-[#F7F8FA]",
                      )}
                    >
                      {d}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((w, i) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => set({ weekday: i })}
                  className={cn("rounded-lg px-3 py-1.5 text-[13px] font-medium", s.weekday === i ? "bg-[#5B3DF5] text-white" : "border border-[#E4E7EE] bg-white text-[#3D4152]")}
                >
                  {w}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="block text-[13px] font-medium text-[#3D4152]">Hold period (days)</span>
              <Input type="number" min={0} max={90} value={s.holdDays} onChange={(e) => set({ holdDays: Number(e.target.value) })} className="h-9 w-28 tabular-nums" />
              <span className="block text-[12px] text-[#8A8FA3]">Only earnings from conversions at least this old are paid, so late reversals don&apos;t cost you.</span>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-[13px] font-medium text-[#3D4152]">Lowest payout, any method ($)</span>
              <Input type="number" min={0} step="0.01" value={s.minimum} onChange={(e) => set({ minimum: Number(e.target.value) })} className="h-9 w-28 tabular-nums" />
              <span className="block text-[12px] text-[#8A8FA3]">A method can ask for more (below).</span>
            </label>
          </div>
        </fieldset>
      </Panel>

      <Panel icon={Wallet} title="Payout methods" description="What publishers can choose. Fees come out of the payout; turning a method off skips publishers who use it until they switch." bodyClassName="px-0 pb-1">
        <fieldset disabled={!canEdit}>
          <div className="hidden grid-cols-[minmax(0,1fr)_96px_96px_96px_56px] items-center gap-3 border-t border-[#EEF0F4] px-5 py-2 text-[12px] font-medium text-[#8A8FA3] sm:grid">
            <span>Method</span>
            <span className="text-right">Minimum $</span>
            <span className="text-right">Fee $</span>
            <span className="text-right">Fee %</span>
            <span className="text-right">On</span>
          </div>
          <ul className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
            {METHODS.map((k) => {
              const m = s.methods[k]
              return (
                <li key={k} className={cn("grid grid-cols-2 items-center gap-3 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_96px_96px_96px_56px]", !m.enabled && "opacity-60")}>
                  <span className="col-span-2 min-w-0 sm:col-span-1">
                    <span className="block text-[14px] font-semibold text-[#0F1222]">{METHOD_INFO[k].label}</span>
                    <span className="block text-[12.5px] text-[#5F6479]">{METHOD_INFO[k].blurb}</span>
                  </span>
                  <label className="flex items-center justify-between gap-2 sm:block">
                    <span className="text-[12px] text-[#8A8FA3] sm:hidden">Minimum $</span>
                    <Input type="number" min={0} step="0.01" value={m.minimum} onChange={(e) => setMethod(k, { minimum: Number(e.target.value) })} className={numField} />
                  </label>
                  <label className="flex items-center justify-between gap-2 sm:block">
                    <span className="text-[12px] text-[#8A8FA3] sm:hidden">Fee $</span>
                    <Input type="number" min={0} step="0.01" value={m.feeFixed} onChange={(e) => setMethod(k, { feeFixed: Number(e.target.value) })} className={numField} />
                  </label>
                  <label className="flex items-center justify-between gap-2 sm:block">
                    <span className="text-[12px] text-[#8A8FA3] sm:hidden">Fee %</span>
                    <Input type="number" min={0} max={20} step="0.1" value={m.feePercent} onChange={(e) => setMethod(k, { feePercent: Number(e.target.value) })} className={numField} />
                  </label>
                  <span className="flex items-center justify-between gap-2 sm:justify-end">
                    <span className="text-[12px] text-[#8A8FA3] sm:hidden">Available</span>
                    <Switch checked={m.enabled} onChange={(v) => setMethod(k, { enabled: v })} label={`${METHOD_INFO[k].label} available`} />
                  </span>
                </li>
              )
            })}
          </ul>
        </fieldset>
      </Panel>

      {canEdit ? (
        <div className="sticky bottom-4 z-10 flex justify-end">
          <Button type="submit" disabled={busy} className="shadow-[0_10px_24px_-10px_rgba(91,61,245,0.6)]">
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Save payout settings
          </Button>
        </div>
      ) : (
        <p className="text-[13px] text-[#5F6479]">Only Finance and owners can change payout settings.</p>
      )}
    </form>
  )
}
