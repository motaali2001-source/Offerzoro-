"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { CalendarDays, Flame, Loader2, Pencil, Target, TrendingDown, TrendingUp, Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label, Surface } from "@/components/publisher/studio"
import { setEarningsGoal } from "@/app/actions/panel"
import type { GoalOverview } from "@/lib/panel/goals"
import { GOAL_EVENT } from "@/lib/panel/events"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"


const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10]
function niceUp(n: number) {
  if (n <= 0) return 50
  const p = 10 ** Math.floor(Math.log10(n))
  return (NICE.find((m) => m * p >= n) ?? 10) * p
}

function suggestions(g: GoalOverview) {
  const base = Math.max(g.lastMonthEarned, g.projected, 40)
  return Array.from(new Set([niceUp(base * 1.1), niceUp(base * 1.6), niceUp(base * 2.5)])).sort((a, b) => a - b)
}

const fmtDay = (date: string, opts: Intl.DateTimeFormatOptions) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" })

export function GoalCard({ initial, className }: { initial: GoalOverview; className?: string }) {
  const [data, setData] = useState(initial)
  const [open, setOpen] = useState(false)
  const [saving, startSaving] = useTransition()
  useEffect(() => setData(initial), [initial])

  useEffect(() => {
    const show = () => setOpen(true)
    if (window.location.hash === "#goal") window.setTimeout(show, 250)
    window.addEventListener(GOAL_EVENT, show)
    return () => window.removeEventListener(GOAL_EVENT, show)
  }, [])

  const save = (amount: number | null) =>
    startSaving(async () => {
      try {
        const next = await setEarningsGoal(amount)
        setData(next)
        setOpen(false)
        toast.success(amount ? `Goal set to ${formatMoney(amount)} this month` : "Goal removed")
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save your goal")
      }
    })

  const { goal, monthEarned, projected, daysLeft, dayOfMonth, daysInMonth } = data
  const pct = goal ? Math.min(100, (monthEarned / goal) * 100) : 0
  const pacePct = goal ? Math.min(100, (projected / goal) * 100) : 0
  const reached = goal !== null && monthEarned >= goal
  const onPace = goal !== null && projected >= goal
  const perDay = goal && !reached ? (goal - monthEarned) / Math.max(1, daysLeft + 1) : 0
  const lastDay = data.calendar[data.calendar.length - 1]?.date
  const monthName = lastDay ? fmtDay(lastDay, { month: "long" }) : "This month's"
  const ideas = suggestions(data)

  return (
    <Surface id="goal" className={cn("flex scroll-mt-24 flex-col p-5 sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label>{monthName} goal</Label>
          <p className="mt-1.5 text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">
            {goal ? (reached ? "Goal reached" : onPace ? "You're on pace" : "A little behind pace") : "Set a monthly goal"}
          </p>
        </div>
        {goal && (
          <Button variant="frost" size="sm" onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-full px-3.5">
            <Pencil /> Edit
          </Button>
        )}
      </div>

      <div className="mt-4 flex items-end gap-2">
        <p className="num text-[34px] font-semibold leading-none tracking-[-0.015em] tabular-nums text-oz-ink">{formatMoney(monthEarned)}</p>
        {goal && <p className="pb-1 text-[15px] tabular-nums text-oz-faint">of {formatMoney(goal)}</p>}
      </div>

      {goal ? (
        <>
          <div className="relative mt-4">
            <div className="h-2.5 overflow-hidden rounded-full bg-oz-ink/[0.07]">
              <div
                className={cn("h-full rounded-full transition-[width] duration-700", reached ? "bg-oz-good" : "bg-[linear-gradient(90deg,#D9C29A,#7BD8A8)]")}
                style={{ width: `${Math.max(pct, 1.5)}%` }}
              />
            </div>
            {!onPace && pacePct > pct + 2 && (
              <span
                aria-hidden="true"
                title={`On pace for ${formatMoney(projected)}`}
                className="absolute -top-1 h-[18px] w-[2px] -translate-x-1/2 rounded-full bg-oz-ink/70"
                style={{ left: `${pacePct}%` }}
              />
            )}
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-[13.5px]">
            <span className="tabular-nums text-oz-muted">{Math.floor(pct)}% done</span>
            <span className="text-oz-faint">
              Day {dayOfMonth} of {daysInMonth}
            </span>
          </div>
          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-oz-ink/[0.06] bg-oz-ink/[0.025] px-3.5 py-3 text-[14px] leading-relaxed text-oz-body">
            {reached ? (
              <>
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-oz-good" />
                <span>
                  You beat your goal by <b className="font-semibold text-oz-ink">{formatMoney(monthEarned - goal)}</b>. Raise the bar for the rest of the month?
                </span>
              </>
            ) : onPace ? (
              <>
                <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-oz-good" />
                <span>
                  At this rate you&apos;ll finish the month near <b className="font-semibold text-oz-ink">{formatMoney(projected)}</b>.
                </span>
              </>
            ) : (
              <>
                <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-oz-warn" />
                <span>
                  On pace for {formatMoney(projected)}. About <b className="font-semibold text-oz-ink">{formatMoney(perDay)} a day</b> gets you there
                  {daysLeft > 0 ? ` in the ${daysLeft + 1} days left` : " today"}.
                </span>
              </>
            )}
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 text-[14px] leading-relaxed text-oz-muted">
            Earned so far this month, on pace for <span className="tabular-nums text-oz-body">{formatMoney(projected)}</span>. Pick a target and we&apos;ll track your pace every day.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {ideas.map((n) => (
              <button
                key={n}
                type="button"
                disabled={saving}
                onClick={() => save(n)}
                className="rounded-full border border-oz-ink/10 bg-oz-ink/[0.04] px-3.5 py-1.5 text-[14px] font-medium tabular-nums text-oz-body transition-colors hover:border-pz/60 hover:bg-pz/15 hover:text-oz-ink disabled:opacity-50"
              >
                {formatMoney(n).replace(".00", "")}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[14px] font-medium text-pz-soft hover:text-oz-ink"
            >
              <Target className="h-3.5 w-3.5" /> Custom
            </button>
          </div>
        </>
      )}

      <div aria-hidden="true" className="min-h-5 flex-1" />
      <dl className="grid grid-cols-3 gap-3 border-t border-oz-ink/[0.07] pt-4">
        <div className="min-w-0">
          <dt className="flex items-center gap-1 text-[13px] text-oz-faint">
            <Flame className="h-3.5 w-3.5 text-oz-orange" /> Streak
          </dt>
          <dd className="mt-1 num text-[17px] font-semibold tracking-[-0.015em] tabular-nums text-oz-ink">
            {data.streak} {data.streak === 1 ? "day" : "days"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[13px] text-oz-faint">Best day</dt>
          <dd className="mt-1 truncate num text-[17px] font-semibold tracking-[-0.015em] tabular-nums text-oz-ink">
            {data.bestDay ? formatMoney(data.bestDay.earnings) : "—"}
          </dd>
          {data.bestDay && <dd className="truncate text-[12.5px] text-oz-faint">{fmtDay(data.bestDay.date, { month: "short", day: "numeric" })}</dd>}
        </div>
        <div className="min-w-0">
          <dt className="text-[13px] text-oz-faint">Last month</dt>
          <dd className="mt-1 truncate num text-[17px] font-semibold tracking-[-0.015em] tabular-nums text-oz-ink">{formatMoney(data.lastMonthEarned)}</dd>
        </div>
      </dl>

      <GoalDialog open={open} onOpenChange={setOpen} goal={goal} ideas={ideas} saving={saving} onSave={save} />
    </Surface>
  )
}

function GoalDialog({
  open,
  onOpenChange,
  goal,
  ideas,
  saving,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  goal: number | null
  ideas: number[]
  saving: boolean
  onSave: (amount: number | null) => void
}) {
  const [value, setValue] = useState(goal ? String(goal) : "")
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) setValue(goal ? String(goal) : "")
  }, [open, goal])

  const amount = Number(value.replace(/[$,\s]/g, ""))
  const valid = value.trim() !== "" && Number.isFinite(amount) && amount >= 1 && amount <= 10_000_000

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          input.current?.focus()
          input.current?.select()
        }}
        className="rounded-[26px] border border-oz-ink/10 bg-oz-surface text-oz-ink sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="text-oz-ink">Monthly earnings goal</DialogTitle>
          <DialogDescription className="text-oz-muted">Only you see it. We&apos;ll show your pace on Home every day.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) onSave(Math.round(amount * 100) / 100)
          }}
          className="space-y-4"
        >
          <label className="block">
            <span className="sr-only">Goal amount in US dollars</span>
            <span className="relative block">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 num text-[22px] font-semibold text-oz-faint">$</span>
              <input
                ref={input}
                inputMode="decimal"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="500"
                className="h-14 w-full rounded-2xl border border-oz-ink/10 bg-oz-ink/[0.04] pl-9 pr-4 num text-[24px] font-semibold tabular-nums tracking-[-0.015em] text-oz-ink outline-none placeholder:text-oz-ghost focus:border-pz focus:ring-4 focus:ring-pz/20"
              />
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {ideas.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setValue(String(n))}
                className={cn(
                  "rounded-full border px-3 py-1 text-[14px] tabular-nums transition-colors",
                  amount === n ? "border-pz bg-pz/20 text-oz-ink" : "border-oz-ink/10 bg-oz-ink/[0.03] text-oz-body hover:text-oz-ink",
                )}
              >
                {formatMoney(n).replace(".00", "")}
              </button>
            ))}
          </div>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center">
            {goal !== null && (
              <button type="button" disabled={saving} onClick={() => onSave(null)} className="h-10 text-[14.5px] text-oz-muted hover:text-oz-bad sm:mr-auto">
                Remove goal
              </button>
            )}
            <Button type="submit" variant="bright" disabled={!valid || saving} className="h-11 rounded-full px-6 font-semibold sm:ml-auto">
              {saving && <Loader2 className="animate-spin" />} Save goal
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ */

// One violet hue, stepped from the surface up: brighter = more earned.
const STEPS = ["rgba(255,255,255,0.055)", "#1E1E24", "#8A6F45", "#D9C29A", "#F3E6C8"]

export function EarningsCalendar({ calendar, className }: { calendar: GoalOverview["calendar"]; className?: string }) {
  const grid = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null)

  const { weeks, months, level, total, activeDays } = useMemo(() => {
    const weeks: (GoalOverview["calendar"][number] | null)[][] = []
    calendar.forEach((d, i) => {
      if (i % 7 === 0) weeks.push([])
      weeks[weeks.length - 1].push(d)
    })
    const last = weeks[weeks.length - 1]
    while (last && last.length < 7) last.push(null)

    // Month name over the week that holds the 1st, if there's room for it.
    const months: { col: number; name: string }[] = []
    weeks.forEach((w, col) => {
      const first = w.find((d) => d && d.date.endsWith("-01"))
      const name = first ? fmtDay(first.date, { month: "short" }) : col === 0 && w[0] ? fmtDay(w[0].date, { month: "short" }) : null
      if (!name) return
      if (months.length && col - months[months.length - 1].col < 3) {
        if (months[months.length - 1].col === 0) months.pop()
        else return
      }
      months.push({ col, name })
    })

    // Rank among the days that earned anything: the top quarter is brightest,
    // and the best day always gets the brightest step.
    const earned = calendar.filter((d) => d.earnings > 0).map((d) => d.earnings).sort((a, b) => a - b)
    const level = (v: number) => {
      if (v <= 0 || !earned.length) return 0
      let atOrBelow = 0
      while (atOrBelow < earned.length && earned[atOrBelow] <= v) atOrBelow++
      return Math.min(4, Math.max(1, Math.ceil((atOrBelow / earned.length) * 4)))
    }

    return {
      weeks,
      months,
      level,
      total: earned.reduce((s, v) => s + v, 0),
      activeDays: earned.length,
    }
  }, [calendar])

  const today = calendar[calendar.length - 1]?.date
  const tipDay = tip ? calendar[tip.i] : null

  const show = (i: number, el: HTMLElement) => {
    const box = grid.current?.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    if (!box) return
    setTip({ i, x: r.left - box.left + r.width / 2, y: r.top - box.top })
  }

  return (
    <Surface className={cn("p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div>
          <Label>Last 16 weeks</Label>
          <p className="mt-1.5 text-[17px] font-semibold tracking-[-0.015em] text-oz-ink">Earnings calendar</p>
        </div>
        <p className="pt-0.5 text-right text-[14px] text-oz-muted">
          <span className="font-semibold tabular-nums text-oz-ink">{formatMoney(total)}</span> · {activeDays} {activeDays === 1 ? "day" : "days"} with earnings
        </p>
      </div>

      <div className="mt-5 flex gap-2">
        <div aria-hidden="true" className="grid shrink-0 grid-rows-[14px_repeat(7,minmax(0,1fr))] gap-[3px] text-[12px] leading-none text-oz-faint sm:gap-1">
          <span />
          {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => (
            <span key={i} className="flex items-center">
              {d}
            </span>
          ))}
        </div>
        <div ref={grid} className="relative min-w-0 max-w-[560px] flex-1" onPointerLeave={() => setTip(null)}>
          <div aria-hidden="true" className="relative h-[14px] text-[12px] leading-none text-oz-faint">
            {months.map((m) => (
              <span key={m.col} className="absolute top-0" style={{ left: `${(m.col / weeks.length) * 100}%` }}>
                {m.name}
              </span>
            ))}
          </div>
          <div role="group" aria-label="Daily earnings, last 16 weeks" className="mt-[3px] grid grid-flow-col grid-rows-7 gap-[3px] sm:mt-1 sm:gap-1" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
            {weeks.flatMap((w, col) =>
              w.map((d, row) => {
                if (!d) return <span key={`${col}-${row}`} aria-hidden="true" className="aspect-square" />
                const i = col * 7 + row
                const lv = level(d.earnings)
                return (
                  <button
                    key={d.date}
                    type="button"
                    aria-label={`${fmtDay(d.date, { weekday: "long", month: "long", day: "numeric" })}: ${d.earnings > 0 ? `${formatMoney(d.earnings)} from ${d.conversions} conversion${d.conversions === 1 ? "" : "s"}` : "no earnings"}`}
                    onPointerEnter={(e) => show(i, e.currentTarget)}
                    onFocus={(e) => show(i, e.currentTarget)}
                    onBlur={() => setTip(null)}
                    className={cn(
                      "aspect-square rounded-[3px] outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-oz-ink/80 sm:rounded-[4px]",
                      d.date === today && "ring-1 ring-oz-ink/60 ring-offset-1 ring-offset-[#09090B]",
                    )}
                    style={{ background: STEPS[lv] }}
                  />
                )
              }),
            )}
          </div>

          {tip && tipDay && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-xl border border-oz-ink/10 bg-[#132820] px-3 py-2 text-[13px] shadow-[0_14px_30px_-12px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.9))]"
              style={{ left: Math.min(Math.max(tip.x, 70), (grid.current?.clientWidth ?? 0) - 70), top: tip.y }}
            >
              <p className="font-semibold tabular-nums text-oz-ink">{tipDay.earnings > 0 ? formatMoney(tipDay.earnings) : "No earnings"}</p>
              <p className="text-oz-muted">
                {tipDay.conversions > 0 && `${tipDay.conversions} conversion${tipDay.conversions === 1 ? "" : "s"} · `}
                {fmtDay(tipDay.date, { weekday: "short", month: "short", day: "numeric" })}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-oz-faint">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" /> Days in UTC, like your reports
        </span>
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          Less
          {STEPS.map((c) => (
            <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
    </Surface>
  )
}
