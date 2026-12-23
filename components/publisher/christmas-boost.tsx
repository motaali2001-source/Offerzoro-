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
    <section id="christmas-boost" aria-labelledby="xmas-title" className="relative scroll-mt-24 overflow-hidden rounded-[14px] border border-[#8B6CFF]/30 bg-[#0C0C12] p-4 sm:p-5">
      <div className="relative grid gap-5 lg:grid-cols-[1fr_1.35fr] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id="xmas-title" className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em] text-white">
              <Gift aria-hidden="true" className="h-[18px] w-[18px] text-[#B9A9FF]" /> Christmas boost
            </h2>
            <span className="rounded-md bg-[#8B6CFF]/[0.16] px-2 py-0.5 text-[12px] font-medium text-[#CBC0FF]">Until {last}</span>
          </div>
          <p className="mt-2.5 max-w-[34rem] text-[14px] leading-relaxed text-[#CFCDE0]">
            Give your users more coins on every offer until {last}. Christmas week is the busiest on offerwalls, and a bigger reward gets more of them to finish offers.
          </p>
          <p className="mt-2 max-w-[34rem] text-[13px] leading-relaxed text-[#A3A1B5]">
            What you earn stays the same; your app credits the extra coins. It ends by itself, and you can switch it off any time.
          </p>
        </div>

        {walls.length === 0 ? (
          <p className="self-center rounded-[12px] border border-white/[0.09] bg-white/[0.03] px-4 py-4 text-[14px] text-[#CFCDE0]">Create an offerwall first, then switch the boost on for it here.</p>
        ) : (
          <ul className="space-y-3 self-center">
            {walls.map((w) => {
              const current = state.get(w.id) ?? null
              return (
                <li key={w.id} className="rounded-[12px] border border-white/[0.09] bg-white/[0.025] p-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="min-w-0 truncate text-[14.5px] font-semibold text-white">{w.name}</p>
                    <p className="text-[13px] text-[#A3A1B5]">
                      {current ? (
                        <>
                          <span className="line-through decoration-white/40">{fmt(w.perDollar)}</span>{" "}
                          <b className="text-[16px] font-semibold tabular-nums text-[#4BE3B0]">{fmt(w.perDollar * current)}</b> {w.currency} per $1
                        </>
                      ) : (
                        <>
                          <b className="text-[16px] font-semibold tabular-nums text-white">{fmt(w.perDollar)}</b> {w.currency} per $1
                        </>
                      )}
                    </p>
                  </div>
                  <div role="radiogroup" aria-label={`Christmas boost for ${w.name}`} className="mt-3 grid grid-cols-4 gap-1 rounded-[10px] border border-white/10 p-[3px]">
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
                            "h-8 rounded-[7px] text-[13.5px] font-semibold tabular-nums transition-colors disabled:opacity-60",
                            on
                              ? c.value
                                ? "bg-[#8B6CFF] text-white"
                                : "bg-white/[0.12] text-white"
                              : "text-[#A3A1B5] hover:bg-white/[0.06] hover:text-white",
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
