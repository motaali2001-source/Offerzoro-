"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeft, ArrowRight, Check, Globe, Loader2, MessageCircle, MonitorSmartphone, ShieldCheck, Smartphone, Sparkles } from "lucide-react"
import { createOfferwall } from "@/app/actions/offerwall"
import { Input } from "@/components/ui/input"
import { Label as CardLabel, Surface } from "@/components/publisher/studio"
import { ColorField, ThemeField, WallPreview } from "@/components/publisher/wall-preview"
import type { WallRules } from "@/lib/ops/wall-rules"
import { cn } from "@/lib/utils"

/** Share of the publisher's earnings a new wall gives its users (the database default). */
const DEFAULT_USER_SHARE = 80

const STEPS = ["Basics", "Rewards", "Look", "Review"] as const

const PLACES = [
  { key: "web", label: "Website", icon: Globe },
  { key: "android", label: "Android app", icon: Smartphone },
  { key: "ios", label: "iOS app", icon: MonitorSmartphone },
  { key: "bot", label: "Telegram / Discord", icon: MessageCircle },
] as const

const CURRENCIES = ["Coins", "Points", "Gems", "Diamonds", "Credits", "Tokens"]

const LOOKS = [
  { name: "Midnight", color: "#6F52FF", theme: "dark" },
  { name: "Ocean", color: "#0EA5E9", theme: "dark" },
  { name: "Emerald", color: "#10B981", theme: "dark" },
  { name: "Ember", color: "#F97316", theme: "dark" },
  { name: "Daylight", color: "#4F46E5", theme: "light" },
  { name: "Rose", color: "#E11D48", theme: "light" },
] as const

function Field({ label, hint, htmlFor, children }: { label: string; hint?: React.ReactNode; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-[13.5px] font-medium text-white/85">
        {label}
      </label>
      {children}
      {hint && <p className="text-[12.5px] leading-relaxed text-white/45">{hint}</p>}
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
        on ? "border-[#8C70FF] bg-[#8C70FF]/15 text-white" : "border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white",
      )}
    >
      {children}
    </button>
  )
}

/** Create a new offerwall in four steps, with a live preview beside it. */
export function OfferwallSetup({ rules, defaultRate = 100 }: { rules: WallRules; defaultRate?: number }) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [place, setPlace] = useState<(typeof PLACES)[number]["key"]>("web")
  const start = Math.min(rules.maxRate, Math.max(rules.minRate, defaultRate))
  const [form, setForm] = useState({
    name: "My Offerwall",
    pointsPerDollar: start,
    currencyName: "Coins",
    publisherCutPercent: 0,
    primaryColor: "#6F52FF",
    theme: "dark",
  })
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const unit = form.currencyName || "Points"
  const userShare = ((100 - form.publisherCutPercent) * DEFAULT_USER_SHARE) / 100
  const example = Math.round(2 * form.pointsPerDollar * (userShare / 100))
  // What a user gets for each $1 you earn: the rate times their share.
  const perDollar = Math.round(form.pointsPerDollar * (userShare / 100) * 100) / 100
  const rateOk = form.pointsPerDollar >= rules.minRate && form.pointsPerDollar <= rules.maxRate
  const presets = [100, 500, 1000, 5000].filter((r) => r >= rules.minRate && r <= rules.maxRate)

  const canNext = step === 0 ? form.name.trim().length >= 2 : step === 1 ? rateOk && unit.trim().length > 0 : true

  async function create() {
    setLoading(true)
    try {
      const created = await createOfferwall(form)
      toast.success(rules.requireApproval ? "Offerwall created. It goes live once an admin approves it." : "Offerwall created")
      if (created?.id) router.push(`/publisher/offerwall/${created.id}?setup=${place}`)
      else router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create offerwall")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        {/* Stepper */}
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => i < step && setStep(i)}
                disabled={i > step}
                className="group w-full text-left disabled:cursor-default"
              >
                <span className={cn("block h-1.5 rounded-full transition-colors", i <= step ? "bg-[linear-gradient(90deg,#8C70FF,#5FD4FF)]" : "bg-white/[0.08]")} />
                <span className={cn("mt-2 flex items-center gap-1.5 text-[12.5px] font-medium", i === step ? "text-white" : i < step ? "text-white/60 group-hover:text-white" : "text-white/30")}>
                  {i < step ? <Check className="h-3.5 w-3.5 text-[#3DDC97]" /> : <span className="tabular-nums">{i + 1}</span>}
                  {label}
                </span>
              </button>
            </li>
          ))}
        </ol>

        <Surface className="space-y-6 p-5 sm:p-7">
          {step === 0 && (
            <>
              <div>
                <CardLabel>Step 1</CardLabel>
                <p className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.03em] text-white">Name your wall</p>
              </div>
              <Field label="Offerwall name" htmlFor="ow-name" hint="Your users see it as the title of the wall.">
                <Input id="ow-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Earn free coins" maxLength={60} autoFocus />
              </Field>
              <Field label="Where will your users see it?" hint="We'll show the right way to add it at the end.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PLACES.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setPlace(p.key)}
                      aria-pressed={place === p.key}
                      className={cn(
                        "flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition-colors",
                        place === p.key ? "border-[#8C70FF] bg-[#8C70FF]/[0.12]" : "border-white/[0.08] bg-white/[0.03] hover:border-white/20",
                      )}
                    >
                      <p.icon className={cn("h-5 w-5", place === p.key ? "text-[#C2B6FF]" : "text-white/45")} />
                      <span className="text-[13px] font-medium text-white">{p.label}</span>
                    </button>
                  ))}
                </div>
              </Field>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <CardLabel>Step 2</CardLabel>
                <p className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.03em] text-white">Set the rewards</p>
              </div>
              <Field label="What do your users collect?">
                <div className="flex flex-wrap gap-2">
                  {CURRENCIES.map((c) => (
                    <Chip key={c} on={form.currencyName === c} onClick={() => set({ currencyName: c })}>
                      {c}
                    </Chip>
                  ))}
                </div>
                <Input value={form.currencyName} onChange={(e) => set({ currencyName: e.target.value })} placeholder="Or type your own" maxLength={20} className="mt-2" />
              </Field>
              <Field
                label={`Exchange rate: ${unit} per $1`}
                htmlFor="ow-rate"
                hint={
                  rateOk ? (
                    <>
                      Your users get {userShare}% of your earnings at this rate: <b className="text-white/80">{perDollar.toLocaleString("en-US")} {unit}</b> for each $1 you earn. An
                      offer paying you <b className="text-white/80">$2.00</b> gives your user <b className="text-white/80">{example.toLocaleString("en-US")} {unit}</b>. You can change the
                      share later.
                    </>
                  ) : (
                    <span className="text-[#FF8080]">
                      Use between {rules.minRate.toLocaleString("en-US")} and {rules.maxRate.toLocaleString("en-US")}.
                    </span>
                  )
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  {presets.map((r) => (
                    <Chip key={r} on={form.pointsPerDollar === r} onClick={() => set({ pointsPerDollar: r })}>
                      {r.toLocaleString("en-US")}
                    </Chip>
                  ))}
                  <Input
                    id="ow-rate"
                    type="number"
                    value={form.pointsPerDollar}
                    onChange={(e) => set({ pointsPerDollar: parseInt(e.target.value) || 0 })}
                    min={rules.minRate}
                    max={rules.maxRate}
                    className="w-32"
                  />
                </div>
              </Field>
              <details className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                <summary className="cursor-pointer text-[13.5px] font-medium text-white/75">Advanced: wall fee</summary>
                <div className="mt-3">
                  <Field label="Wall fee (%)" htmlFor="ow-cut" hint="Taken off what you earn on this wall before rewards. Keep it at 0 for your full payout.">
                    <Input
                      id="ow-cut"
                      type="number"
                      value={form.publisherCutPercent}
                      onChange={(e) => set({ publisherCutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                      min={0}
                      max={100}
                      className="w-32"
                    />
                  </Field>
                </div>
              </details>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <CardLabel>Step 3</CardLabel>
                <p className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.03em] text-white">Pick a look</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {LOOKS.map((l) => {
                  const on = form.primaryColor.toLowerCase() === l.color.toLowerCase() && form.theme === l.theme
                  return (
                    <button
                      key={l.name}
                      type="button"
                      onClick={() => set({ primaryColor: l.color, theme: l.theme })}
                      className={cn("overflow-hidden rounded-2xl border text-left transition-all", on ? "border-[#8C70FF] shadow-[0_0_0_1px_#8C70FF]" : "border-white/[0.08] hover:border-white/25")}
                    >
                      <span className={cn("block h-16 p-2.5", l.theme === "dark" ? "bg-[#0E0F17]" : "bg-[#F4F5F8]")}>
                        <span className="block h-2 w-14 rounded-full" style={{ background: l.color }} />
                        <span className={cn("mt-2 block h-1.5 w-20 rounded-full", l.theme === "dark" ? "bg-white/15" : "bg-black/10")} />
                        <span className="mt-1.5 inline-block rounded-md px-2 py-0.5 text-[9px] font-bold text-white" style={{ background: l.color }}>
                          +250
                        </span>
                      </span>
                      <span className="flex items-center justify-between px-3 py-2 text-[13px] font-medium text-white">
                        {l.name}
                        {on && <Check className="h-4 w-4 text-[#C2B6FF]" />}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Custom accent colour">
                  <ColorField id="ow-color" value={form.primaryColor} onChange={(v) => set({ primaryColor: v })} />
                </Field>
                <Field label="Theme">
                  <ThemeField value={form.theme} onChange={(v) => set({ theme: v })} />
                </Field>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <CardLabel>Step 4</CardLabel>
                <p className="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.03em] text-white">Check and create</p>
              </div>
              <dl className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-black/20 text-[14px]">
                {[
                  ["Name", form.name],
                  ["Shown on", PLACES.find((p) => p.key === place)?.label ?? "Website"],
                  ["Exchange rate", `$1 = ${form.pointsPerDollar.toLocaleString("en-US")} ${unit}`],
                  ["Users get", `${userShare}% of what you earn = ${perDollar.toLocaleString("en-US")} ${unit} per $1`],
                  ["Look", `${LOOKS.find((l) => l.color.toLowerCase() === form.primaryColor.toLowerCase() && l.theme === form.theme)?.name ?? "Custom"} · ${form.theme}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                    <dt className="text-white/50">{k}</dt>
                    <dd className="truncate text-right font-medium text-white">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-start gap-3 rounded-2xl border border-[#8C70FF]/20 bg-[#8C70FF]/[0.07] p-4 text-[13.5px] text-white/70">
                {rules.requireApproval ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" /> : <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#C2B6FF]" />}
                <p>
                  {rules.requireApproval
                    ? "Our team reviews new walls before they go live, usually within a day. You can set up the integration meanwhile."
                    : place === "web"
                      ? "Next you get an iframe and a link to put on your site."
                      : place === "bot"
                        ? "Next you get a link to send from your bot, with your user's ID in it."
                        : "Next you get a link to open in a WebView in your app, with your user's ID in it."}
                </p>
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium text-white/60 hover:text-white disabled:invisible"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                disabled={!canNext}
                className="flex h-11 items-center gap-1.5 rounded-full bg-white px-6 text-[14px] font-semibold text-[#07080C] transition hover:bg-white/90 disabled:opacity-40"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={create}
                disabled={loading}
                className="flex h-11 items-center gap-2 rounded-full bg-[linear-gradient(135deg,#8C70FF,#5B3DF5)] px-6 text-[14px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(124,92,255,0.9)] disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Create offerwall
              </button>
            )}
          </div>
        </Surface>
      </div>

      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <Surface className="overflow-hidden p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <CardLabel>Live preview</CardLabel>
              <span className="text-[12px] text-white/35">What your users see</span>
            </div>
            <WallPreview className="mt-5" name={form.name} currency={unit} color={form.primaryColor} theme={form.theme} pointsPerDollar={form.pointsPerDollar} userShare={userShare} />
          </Surface>
        </div>
      </div>
    </div>
  )
}
