"use client"

import { Check, Gift, Moon, Search, Sun } from "lucide-react"
import { SAMPLE_OFFERS } from "@/components/marketing/mockups"
import { CurrencyToken, accentInk, textOn, tint } from "@/components/offerwall/wall-theme"
import { cn } from "@/lib/utils"

/* Sample rewards for the preview: what $2, $0.50 and $4.80 offers pay your users. */
const SAMPLE_PAYOUTS = [2, 0.5, 4.8]

/**
 * A small live preview of the wall as the publisher sets it up: name,
 * currency, colour and theme update as they type. Offers are clearly samples.
 */
export function WallPreview({
  name,
  currency,
  color,
  theme,
  pointsPerDollar,
  userShare = 100,
  className,
}: {
  name: string
  currency: string
  color: string
  theme: string
  pointsPerDollar: number
  userShare?: number
  className?: string
}) {
  const dark = theme !== "light"
  const accent = /^#[0-9a-f]{6}$/i.test(color) ? color : "#8B7BFF"
  const onAccent = textOn(accent)
  const ink = accentInk(accent, dark)
  const unit = currency.trim() || "Points"
  const pts = (usd: number) => Math.max(1, Math.round(usd * (pointsPerDollar || 0) * (userShare / 100)))

  return (
    <div className={cn("mx-auto w-[280px]", className)}>
      <div className="rounded-[42px] bg-gradient-to-b from-[#2A2C38] to-[#14151C] p-[7px] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.1)]">
        <div className={cn("relative h-[520px] overflow-hidden rounded-[35px]", dark ? "bg-[#0E1014] text-white" : "bg-[#F6F7F9] text-[#11131C]")}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[420px] -translate-x-1/2 rounded-full"
            style={{ background: `radial-gradient(closest-side, ${accent}, transparent)`, opacity: dark ? 0.35 : 0.14 }}
          />
          <div className="absolute left-1/2 top-[9px] z-10 h-[22px] w-[80px] -translate-x-1/2 rounded-full bg-black" />
          <div className={cn("relative border-b pt-10", dark ? "border-white/[0.07]" : "border-[#E7E9EF]")}>
            <div className="flex items-center justify-between gap-2 px-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]" style={{ background: accent, color: onAccent }}>
                  <Gift className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold leading-tight">{name.trim() || "Rewards"}</p>
                  <p className={cn("truncate text-[10.5px] leading-tight", dark ? "text-white/50" : "text-[#5F6479]")}>Complete offers, earn {unit}</p>
                </div>
              </div>
              <span
                className={cn(
                  "flex shrink-0 items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-2 text-[11.5px] font-semibold",
                  dark ? "border-white/10 bg-white/[0.06]" : "border-[#E7E9EF] bg-white",
                )}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full" style={{ background: tint(accent, dark ? 22 : 12), color: ink }}>
                  <CurrencyToken className="h-3 w-3" />
                </span>
                0
              </span>
            </div>
            <div className="mt-3 flex gap-4 px-4 text-[11.5px]">
              <span className="relative pb-2 font-medium">
                Earn
                <span className="absolute inset-x-0 -bottom-px h-[2px] rounded-full" style={{ background: accent }} />
              </span>
              <span className={cn("pb-2", dark ? "text-white/50" : "text-[#5F6479]")}>My rewards</span>
            </div>
          </div>
          <div className="relative px-3.5 pt-3">
            <div className={cn("flex h-8 items-center gap-2 rounded-lg border px-2.5 text-[11px]", dark ? "border-white/[0.07] bg-white/[0.05] text-white/40" : "border-[#E7E9EF] bg-white text-[#8A8FA3]")}>
              <Search className="h-3.5 w-3.5" /> Search offers
            </div>
            <p className="mt-3.5 text-[12px] font-semibold">All offers</p>
            <div className={cn("mt-1.5 divide-y rounded-xl border px-2.5", dark ? "divide-white/[0.06] border-white/[0.07] bg-[#1A1D24]" : "divide-[#F0F1F5] border-[#E7E9EF] bg-white")}>
              {SAMPLE_OFFERS.slice(0, 3).map((o, i) => (
                <div key={o.id} className="flex items-center gap-2.5 py-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={o.image} alt="" className="h-9 w-9 shrink-0 rounded-[10px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold">{o.name}</p>
                    <p className={cn("truncate text-[10px]", dark ? "text-white/45" : "text-[#5F6479]")}>{o.category}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-[10.5px] font-semibold tabular-nums" style={{ background: accent, color: onAccent }}>
                    <CurrencyToken className="h-3 w-3" />+{pts(SAMPLE_PAYOUTS[i]).toLocaleString("en-US")}
                  </span>
                </div>
              ))}
            </div>
            <p className={cn("mt-3 text-center text-[10px]", dark ? "text-white/30" : "text-[#8A8FA3]")}>Sample offers · real ones load in your wall</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export const SWATCHES = ["#8B7BFF", "#EC4899", "#3FB68B", "#0EA5E9", "#D99A3E", "#E36464", "#14B8A6", "#F4F5F9"]

/** Colour picker: a row of swatches plus a custom colour. */
export function ColorField({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const current = value.toLowerCase()
  return (
    <div className="flex flex-wrap items-center gap-2">
      {SWATCHES.map((c) => {
        const on = current === c.toLowerCase()
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-label={`Use colour ${c}`}
            aria-pressed={on}
            className={cn("flex h-9 w-9 items-center justify-center rounded-full ring-offset-2 ring-offset-[#15181E] transition-transform active:scale-95", on && "ring-2 ring-white")}
            style={{ background: c }}
          >
            {on && <Check className="h-4 w-4" style={{ color: textOn(c) }} strokeWidth={3} />}
          </button>
        )
      })}
      <label className="relative flex h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] pl-1 pr-3 text-[12.5px] text-white/70">
        <input
          id={id}
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#8B7BFF"}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
          aria-label="Pick a custom colour"
        />
        <span className="font-mono uppercase">{value}</span>
      </label>
    </div>
  )
}

/** Light / dark choice for the wall. */
export function ThemeField({ value, onChange }: { value: string; onChange: (v: "dark" | "light") => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(["dark", "light"] as const).map((t) => {
        const on = value === t
        return (
          <button
            key={t}
            type="button"
            onClick={() => onChange(t)}
            aria-pressed={on}
            className={cn(
              "flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors",
              on ? "border-[#8B7BFF]/60 bg-[#8B7BFF]/[0.1]" : "border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16]",
            )}
          >
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", t === "dark" ? "bg-[#0E1014] text-white ring-1 ring-white/10" : "bg-[#F6F7F9] text-[#11131C]")}>
              {t === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </span>
            <span>
              <span className="block text-[14px] font-medium capitalize text-white">{t}</span>
              <span className="block text-[12px] text-white/45">{t === "dark" ? "Black, glowing accents" : "Bright and clean"}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
