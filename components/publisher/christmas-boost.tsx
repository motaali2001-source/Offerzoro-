"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { setChristmasBoost, type ChristmasWall } from "@/app/actions/christmas-boost"
import { Garland, Snowfall } from "@/components/zoro/festive"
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
    <section id="christmas-boost" aria-labelledby="xmas-title" className="z-wine pz-dark relative scroll-mt-24 overflow-hidden rounded-[26px] text-oz-ink">
      <Garland className="absolute inset-x-0 top-[-2px] h-auto w-full" width={1200} height={80} swags={4} sag={16} per={4} id="xmas-garland" />
      <Snowfall count={12} height={340} className="left-auto w-[38%]" />
      <div className="relative grid gap-6 px-6 pb-6 pt-20 sm:px-7 sm:pb-7 lg:grid-cols-[1fr_1.35fr] lg:gap-8">
        <div>
          <h2 id="xmas-title" className="font-display text-[46px] leading-[0.95] text-pz-soft sm:text-[56px]">
            Christmas boost
          </h2>
          <p className="mt-3 max-w-[30rem] text-[15.5px] leading-relaxed text-oz-ink">
            Give your users more coins on every offer until {last}. Christmas week is the busiest on offerwalls, and a bigger reward gets more of them to finish
            offers.
          </p>
          <p className="mt-3 max-w-[30rem] text-[14px] leading-relaxed text-oz-body">
            What you earn stays the same; your app credits the extra coins. It ends by itself, and you can switch it off any time.
          </p>
        </div>

        {walls.length === 0 ? (
          <p className="self-center rounded-2xl bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.3))] px-4 py-4 text-[15px] text-oz-ink">Create an offerwall first, then switch the boost on for it here.</p>
        ) : (
          <ul className="space-y-3 self-center">
            {walls.map((w) => {
              const current = state.get(w.id) ?? null
              return (
                <li key={w.id} className="rounded-2xl bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.3))] p-4 shadow-[inset_0_0_0_1px_rgba(217,194,154,0.16)]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="min-w-0 truncate text-[16px] font-semibold">{w.name}</p>
                    <p className="text-[14px] text-oz-body">
                      {current ? (
                        <>
                          <span className="line-through decoration-oz-ink/50">{fmt(w.perDollar)}</span>{" "}
                          <b className="num text-[20px] font-semibold text-pz-soft">{fmt(w.perDollar * current)}</b> {w.currency} per $1
                        </>
                      ) : (
                        <>
                          <b className="num text-[20px] font-semibold text-oz-ink">{fmt(w.perDollar)}</b> {w.currency} per $1
                        </>
                      )}
                    </p>
                  </div>
                  <div role="radiogroup" aria-label={`Christmas boost for ${w.name}`} className="mt-3 grid grid-cols-4 gap-1.5">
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
                            "h-10 rounded-xl text-[15px] font-semibold transition-colors disabled:opacity-60",
                            on
                              ? c.value
                                ? "bg-[linear-gradient(180deg,#F3E6C8,#D9C29A)] text-[#2A070F]"
                                : "bg-oz-ink/15 text-oz-ink"
                              : "bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.3))] text-oz-body hover:bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.45))] hover:text-oz-ink",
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
