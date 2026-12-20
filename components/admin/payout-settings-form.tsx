"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CalendarClock, ChevronLeft, ChevronRight, Loader2, Save, Wallet, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Panel } from "@/components/shared/ui-kit"
import { savePayoutSettingsAction } from "@/app/actions/payouts-admin"
import {
  addDays,
  formatRunDate,
  isScheduleDay,
  METHOD_INFO,
  METHODS,
  nextRunDate,
  normalizeSettings,
  scheduleLabel,
  todayInTz,
  WEEKDAYS,
  type PayoutSettings,
} from "@/lib/payouts/config"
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

/**
 * Pick the next payout date on a calendar. The picked date replaces the
 * schedule's next date; schedule days before it are skipped, and after it
 * payouts follow the schedule again. Picking the schedule's own next date,
 * or the picked date again, goes back to the schedule.
 */
function NextPayoutCalendar({ settings, onPick, disabled }: { settings: PayoutSettings; onPick: (ymd: string | null) => void; disabled: boolean }) {
  const today = todayInTz()
  const first = addDays(today, 1)
  const last = addDays(today, 366)
  const next = nextRunDate(settings)
  const scheduleNext = nextRunDate({ ...settings, nextDate: null })
  const picked = settings.nextDate && settings.nextDate >= today ? settings.nextDate : null
  const [view, setView] = useState(() => next.slice(0, 7))
  // When the next payout moves to another month, show that month.
  const [shownNext, setShownNext] = useState(next)
  if (shownNext !== next) {
    setShownNext(next)
    setView(next.slice(0, 7))
  }
  const [y, m] = view.split("-").map(Number)
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${view}-${String(i + 1).padStart(2, "0")}`),
  ]
  const monthName = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
  const shift = (n: number) => setView(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7))

  return (
    <div className="grid gap-5 rounded-xl border border-[#E4E7EE] p-4 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
      <div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => shift(-1)}
            disabled={view <= today.slice(0, 7)}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#3D4152] hover:bg-[#F7F8FA] disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-[14px] font-semibold text-[#0F1222]" aria-live="polite">
            {monthName}
          </p>
          <button
            type="button"
            onClick={() => shift(1)}
            disabled={view >= last.slice(0, 7)}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#3D4152] hover:bg-[#F7F8FA] disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11.5px] font-medium text-[#8A8FA3]" aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w}>{w.slice(0, 2)}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={`Payout dates in ${monthName}`}>
          {cells.map((ymd, i) => {
            if (!ymd) return <span key={`b${i}`} />
            const isNext = ymd === next
            const scheduleDay = isScheduleDay(settings, ymd)
            const skipped = scheduleDay && !!picked && ymd < picked && ymd >= today
            const out = ymd < first || ymd > last
            const isToday = ymd === today
            const label = `${formatRunDate(ymd)}${isNext ? ", next payout" : skipped ? ", schedule day skipped" : scheduleDay ? ", schedule day" : ""}`
            return (
              <button
                key={ymd}
                type="button"
                disabled={disabled || out}
                aria-label={label}
                aria-pressed={isNext}
                title={skipped ? `Skipped: the next payout is on ${formatRunDate(picked!)}` : undefined}
                onClick={() => onPick(ymd === picked || ymd === scheduleNext ? null : ymd)}
                className={cn(
                  "relative flex h-9 flex-col items-center justify-center rounded-lg text-[13px] tabular-nums transition-colors",
                  isNext
                    ? "bg-[#5B3DF5] font-semibold text-white"
                    : out
                      ? "text-[#C3C7D2]"
                      : "text-[#0F1222] hover:bg-[#F1EEFF]",
                  isToday && !isNext && "ring-1 ring-inset ring-[#0F1222]/25",
                  skipped && "text-[#8A8FA3] line-through",
                )}
              >
                {Number(ymd.slice(8))}
                {scheduleDay && !isNext && (
                  <span aria-hidden className={cn("absolute bottom-1 h-1 w-1 rounded-full", skipped || out ? "bg-[#C3C7D2]" : "bg-[#5B3DF5]")} />
                )}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#5F6479]">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-3 rounded bg-[#5B3DF5]" /> Next payout
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#5B3DF5]" /> Schedule day
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-2">
        <p className="text-[12.5px] font-medium text-[#5F6479]">Next payout</p>
        <p className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-[#0F1222]">{formatRunDate(next)}</p>
        <p className="text-[13px] leading-relaxed text-[#3D4152]">
          {picked
            ? `Picked on the calendar. Schedule days before it are skipped; after it, payouts follow the schedule again (${scheduleLabel(settings).toLowerCase()}).`
            : `From the schedule: ${scheduleLabel(settings).toLowerCase()}. Pick any date on the calendar to move the next payout.`}
        </p>
        {picked && (
          <div>
            <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onPick(null)}>
              Follow the schedule ({formatRunDate(scheduleNext)})
            </Button>
          </div>
        )}
        {!settings.autoCreate && (
          <p className="text-[12.5px] font-medium text-[#B45309]">Automatic payouts are off, so nothing is created on this date by itself. Press Run on the Payouts tab.</p>
        )}
        <p className="text-[12px] text-[#8A8FA3]">
          Payouts are created at about 11:45 India time on the day. To pay out today, press Run on the Payouts tab. Publishers see the new date once you save.
        </p>
      </div>
    </div>
  )
}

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
      <Panel icon={CalendarClock} title="Schedule" description={`${scheduleLabel(preview)}, India time. Next payout run: ${formatRunDate(nextRunDate(preview))}${preview.nextDate && preview.nextDate >= todayInTz() ? " (picked on the calendar)" : ""}.`}>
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

          <div className="space-y-2">
            <p className="text-[13px] font-medium text-[#3D4152]">Next payout date</p>
            <NextPayoutCalendar settings={preview} onPick={(nextDate) => set({ nextDate })} disabled={!canEdit} />
          </div>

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

      <Panel icon={Zap} title="Withdraw now" description="Publishers can take money that has passed the hold before the payout day. Each request lands in your payout list to pay like any other; the early fee comes off on top of the method's fee.">
        <fieldset disabled={!canEdit} className="space-y-4">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-[#E4E7EE] px-4 py-3">
            <span>
              <span className="block text-[14px] font-semibold text-[#0F1222]">Let publishers withdraw early</span>
              <span className="block text-[12.5px] text-[#5F6479]">Off: money only goes out on payout days.</span>
            </span>
            <Switch checked={s.early.enabled} onChange={(v) => set({ early: { ...s.early, enabled: v } })} label="Let publishers withdraw early" />
          </label>
          <div className={cn("grid gap-4 sm:grid-cols-3", !s.early.enabled && "opacity-60")}>
            <label className="block space-y-1.5">
              <span className="block text-[13px] font-medium text-[#3D4152]">Early fee (%)</span>
              <Input type="number" min={0} max={20} step="0.1" value={s.early.feePercent} onChange={(e) => set({ early: { ...s.early, feePercent: Number(e.target.value) } })} className="h-9 w-28 tabular-nums" />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-[13px] font-medium text-[#3D4152]">Early fee, fixed ($)</span>
              <Input type="number" min={0} step="0.01" value={s.early.feeFixed} onChange={(e) => set({ early: { ...s.early, feeFixed: Number(e.target.value) } })} className="h-9 w-28 tabular-nums" />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-[13px] font-medium text-[#3D4152]">Smallest withdrawal ($)</span>
              <Input type="number" min={0} step="0.01" value={s.early.minimum} onChange={(e) => set({ early: { ...s.early, minimum: Number(e.target.value) } })} className="h-9 w-28 tabular-nums" />
              <span className="block text-[12px] text-[#8A8FA3]">A method&apos;s own minimum still applies when higher.</span>
            </label>
          </div>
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
