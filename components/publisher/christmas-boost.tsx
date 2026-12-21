"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Gift } from "lucide-react"
import { toast } from "sonner"
import { setChristmasBoost, type ChristmasWall } from "@/app/actions/christmas-boost"
import { cn } from "@/lib/utils"

const CHOICES: { value: number | null; label: string }[] = [
  { value: null, label: "Off" },
  { value: 1.25, label: "1.25×" },
  { value: 1.5, label: "1.5×" },
  { value: 2, label: "2×" },
]

const fmt = (n: number) => Math.round(n).toLocaleString("en-US")

/**
 * Christmas boost on the publisher dashboard: per wall, pick how many more
 * coins your users get on every offer until 6 January. Only the coins your
 * app credits change; your earnings don't.
 */
export function ChristmasBoostCard({ walls, endsAt }: { walls: ChristmasWall[]; endsAt: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [busy, setBusy] = useState<number | null>(null)
  const [state, setState] = useState(() => new Map(walls.map((w) => [w.id, w.multiplier])))
  const last = new Date(new Date(endsAt).getTime() - 1).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })

  function choose(wall: ChristmasWall, value: number | null) {
    if ((state.get(wall.id) ?? null) === value) return
    setBusy(wall.id)
    start(async () => {
      const res = await setChristmasBoost(wall.id, value)
      setBusy(null)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setState((m) => new Map(m).set(wall.id, value))
      toast.success(value ? `${wall.name}: Christmas boost ${value}× is on until ${last}` : `${wall.name}: Christmas boost is off`)
      router.refresh()
    })
  }

  return (
    <section id="christmas-boost" aria-labelledby="xmas-title" className="mn-edge relative scroll-mt-24 overflow-hidden rounded-[26px] bg-[#0C0D15] p-6 sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-40 h-[420px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.38),transparent)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-44 right-0 h-[380px] w-[480px] rounded-full bg-[radial-gradient(closest-side,rgba(61,220,151,0.14),transparent)]" />
      <div aria-hidden="true" className="mn-grain" />
      <div className="relative grid gap-6 lg:grid-cols-[1fr_1.35fr] lg:gap-8">
        <div>
          <p className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/45">
            <Gift className="h-3.5 w-3.5 text-[#C2B6FF]" /> Until {last}
          </p>
          <h2 id="xmas-title" className="mt-2.5 font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[34px]">
            Christmas <span className="text-[#3DDC97]">boost</span>
          </h2>
          <p className="mt-3 max-w-[30rem] text-[14.5px] leading-relaxed text-white/65">
            Give your users more coins on every offer until {last}. Christmas week is the busiest on offerwalls, and a bigger reward gets more of them to finish offers.
          </p>
          <p className="mt-2.5 max-w-[30rem] text-[13px] leading-relaxed text-white/45">
            What you earn stays the same; your app credits the extra coins. It ends by itself, and you can switch it off any time.
          </p>
        </div>

        {walls.length === 0 ? (
          <p className="self-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-4 text-[14px] text-white/65">Create an offerwall first, then switch the boost on for it here.</p>
        ) : (
          <ul className="space-y-3 self-center">
            {walls.map((w) => {
              const current = state.get(w.id) ?? null
              return (
                <li key={w.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="min-w-0 truncate text-[14.5px] font-semibold text-white">{w.name}</p>
                    <p className="text-[13px] text-white/55">
                      {current ? (
                        <>
                          <span className="line-through decoration-white/40">{fmt(w.perDollar)}</span>{" "}
                          <b className="font-display text-[17px] font-semibold tabular-nums text-[#3DDC97]">{fmt(w.perDollar * current)}</b> {w.currency} per $1
                        </>
                      ) : (
                        <>
                          <b className="font-display text-[17px] font-semibold tabular-nums text-white">{fmt(w.perDollar)}</b> {w.currency} per $1
                        </>
                      )}
                    </p>
                  </div>
                  <div role="radiogroup" aria-label={`Christmas boost for ${w.name}`} className="mt-3 grid grid-cols-4 gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
                    {CHOICES.map((c) => {
                      const on = current === c.value
                      return (
                        <button
                          key={c.label}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={pending && busy === w.id}
                          onClick={() => choose(w, c.value)}
                          className={cn(
                            "h-8 rounded-full text-[13.5px] font-semibold transition-colors disabled:opacity-60",
                            on
                              ? c.value
                                ? "bg-[#7C5CFF] text-white shadow-[0_8px_22px_-10px_rgba(124,92,255,0.9)]"
                                : "bg-white text-[#07080C]"
                              : "text-white/60 hover:bg-white/[0.06] hover:text-white",
                          )}
                        >
                          {c.label}
                        </button>
                      )
                    })}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
