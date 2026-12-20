"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Gift,
  LayoutGrid,
  Loader2,
  Lock,
  Share2,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { finishOnboarding, registerAsPublisher } from "@/app/actions/publisher"
import { COUNTRIES, countryFlag } from "@/lib/countries"
import { TRAFFIC_SOURCES } from "@/lib/publisher/account-options"
import { cn } from "@/lib/utils"

type Props = {
  userEmail: string
  userName?: string | null
  /** Guessed from the visitor's IP; they can change it. */
  defaultCountry?: string
  /** Name of the publisher whose invite link brought them here. */
  invitedBy?: string | null
  /** Highest level bonus %, 0 when levels are off. */
  topBonus?: number
  /** Referral share %, 0 when referrals are off. */
  referralRate?: number
}

/** What to put in the link field, based on where their users come from. */
function linkHint(sources: string[]) {
  if (sources.includes("telegram")) return "t.me/yourchannel"
  if (sources.includes("youtube")) return "youtube.com/@yourchannel"
  if (sources.includes("android")) return "play.google.com/store/apps/details?id=…"
  if (sources.includes("ios")) return "apps.apple.com/app/…"
  if (sources.includes("discord")) return "discord.gg/yourserver"
  return "yoursite.com"
}

const pct = (n: number) => `${Number(n.toFixed(2))}%`

export function RegisterPublisher({ userEmail, userName, defaultCountry = "", invitedBy, topBonus = 0, referralRate = 0 }: Props) {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2>(1)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState<{ id: string } | null>(null)
  const [form, setForm] = useState({
    name: userName || "",
    country: defaultCountry,
    company: "",
    sources: [] as string[],
    website: "",
    contact: "",
  })
  const cardRef = useRef<HTMLDivElement>(null)
  // On phones, keep the card in view when the step changes.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = cardRef.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [step, done])
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  const perks = useMemo(
    () =>
      [
        { icon: LayoutGrid, title: "Offers and offerwalls", text: "Promote single offers, or launch an offerwall in your own colours and currency." },
        { icon: BarChart3, title: "Live reports", text: "Every click and conversion, by offer, country and sub ID." },
        topBonus > 0 && { icon: Trophy, title: `Up to +${pct(topBonus)} level bonus`, text: "Earn more each month and every conversion pays a little extra." },
        referralRate > 0 && { icon: Users, title: `${pct(referralRate)} for every invite`, text: "Bring other publishers and earn a share of what they make, paid by us." },
        { icon: Wallet, title: "Payouts from your wallet", text: "Request a payout as soon as you reach the minimum." },
      ].filter(Boolean) as { icon: typeof Gift; title: string; text: string }[],
    [topBonus, referralRate],
  )

  const toggleSource = (key: string) =>
    set("sources", form.sources.includes(key) ? form.sources.filter((s) => s !== key) : [...form.sources, key])

  const next = () => {
    if (form.name.trim().length < 2) return toast.error("Please enter your name")
    if (!form.country) return toast.error("Please choose your country")
    setStep(2)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (step === 1) return next()
    setLoading(true)
    try {
      const created = await registerAsPublisher({
        name: form.name,
        company: form.company || undefined,
        website: form.website || undefined,
        country: form.country || undefined,
        trafficSources: form.sources,
        contact: form.contact || undefined,
      })
      setDone({ id: String(created?.visibleAffId ?? created?.id ?? "") })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn't open your panel. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="portal-enter grid w-full max-w-[1040px] grid-cols-1 items-start gap-7 lg:grid-cols-[1fr_460px] lg:items-center lg:gap-14">
      {/* Intro */}
      <div>
        {invitedBy ? (
          <p className="inline-flex items-center gap-2 rounded-full border border-oz-good/25 bg-oz-good/10 px-3 py-1 text-[13.5px] font-medium text-oz-good">
            <Gift className="h-3.5 w-3.5" /> Invited by {invitedBy}
          </p>
        ) : (
          <p className="inline-flex items-center gap-2 rounded-full border border-oz-ink/10 bg-oz-ink/[0.04] px-3 py-1 text-[13.5px] font-medium text-oz-muted">
            <Sparkles className="h-3.5 w-3.5 text-pz-soft" /> Free publisher account
          </p>
        )}
        <h1 className="mt-4 text-balance text-[30px] font-semibold leading-[1.05] tracking-[-0.015em] text-oz-ink sm:text-[44px]">
          Turn your traffic into earnings
        </h1>
        <p className="mt-3 max-w-[470px] text-pretty text-[16px] leading-relaxed text-oz-muted sm:text-[16.5px]">
          Two quick steps and your panel opens: offers, offerwalls, live reports and your wallet.
        </p>
        <ul className="mt-9 hidden space-y-5 lg:block">
          {perks.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-oz-ink/10 bg-oz-ink/[0.04] text-pz-soft">
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-[16px] font-medium text-oz-ink">{title}</span>
                <span className="block text-[14.5px] leading-relaxed text-oz-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Card */}
      <div ref={cardRef} className="mn-edge relative scroll-mt-20 overflow-hidden rounded-[28px] pz-card">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgba(217,194,154,0.28),transparent)]" />
        {done ? (
          <Welcome id={done.id} name={form.name} referralRate={referralRate} onOpen={() => finishOnboarding().finally(() => router.refresh())} />
        ) : (
          <form onSubmit={submit} className="relative p-5 sm:p-7" noValidate>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-medium text-oz-muted">Step {step} of 2</p>
              <p className="text-[13.5px] text-oz-faint">{step === 1 ? "About you" : "Your audience"}</p>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5" aria-hidden="true">
              {[1, 2].map((n) => (
                <span key={n} className={cn("h-1.5 rounded-full transition-colors duration-300", n <= step ? "bg-[linear-gradient(90deg,#D9C29A,#7BD8A8)]" : "bg-oz-ink/10")} />
              ))}
            </div>

            {step === 1 ? (
              <div key="s1" className="portal-enter mt-6 space-y-4">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-oz-ink">Tell us who you are</h2>
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" className="h-12" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" required autoComplete="name" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Input id="email" className="h-12 pr-10" value={userEmail} disabled />
                    <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-oz-faint" aria-hidden="true" />
                  </div>
                  <p className="text-[13px] text-oz-faint">From your sign-in. Payout codes and notices go here.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="country">Country</Label>
                  <div className="relative">
                    <select
                      id="country"
                      value={form.country}
                      onChange={(e) => set("country", e.target.value)}
                      required
                      autoComplete="country"
                      className={cn(
                        "h-12 w-full appearance-none rounded-lg border border-oz-field bg-oz-surface pl-4 pr-10 text-[16px] outline-none transition-[box-shadow,border-color] focus-visible:border-oz-brand focus-visible:ring-[3px] focus-visible:ring-oz-brand/15",
                        form.country ? "text-oz-ink" : "text-oz-faint",
                      )}
                    >
                      <option value="" disabled>
                        Choose your country
                      </option>
                      {COUNTRIES.map(([code, name]) => (
                        <option key={code} value={code}>
                          {countryFlag(code)} {name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-oz-faint" aria-hidden="true" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="company">
                    Company or brand <span className="font-normal text-oz-faint">(optional)</span>
                  </Label>
                  <Input id="company" className="h-12" value={form.company} onChange={(e) => set("company", e.target.value)} placeholder="Your company or channel name" autoComplete="organization" />
                </div>
                <Button type="submit" variant="bright" className="mt-2 h-12 w-full rounded-full text-[16px] font-semibold">
                  Continue <ArrowRight />
                </Button>
              </div>
            ) : (
              <div key="s2" className="portal-enter mt-6 space-y-5">
                <div>
                  <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-oz-ink">Where do your users come from?</h2>
                  <p className="mt-1 text-[14px] text-oz-muted">Pick all that apply. It helps us match you with offers that convert.</p>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Traffic sources">
                  {TRAFFIC_SOURCES.map((t) => {
                    const on = form.sources.includes(t.key)
                    return (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleSource(t.key)}
                        className={cn(
                          "inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[14.5px] font-medium transition-colors [-webkit-tap-highlight-color:transparent]",
                          on ? "border-pz/60 bg-pz/20 text-oz-ink" : "border-oz-ink/10 bg-oz-ink/[0.03] text-oz-body hover:border-oz-ink/20 hover:text-oz-ink",
                        )}
                      >
                        {on && <Check className="h-3.5 w-3.5 text-pz-soft" />}
                        {t.label}
                      </button>
                    )
                  })}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="website">
                    Link to your site, app or channel <span className="font-normal text-oz-faint">(optional)</span>
                  </Label>
                  <Input
                    id="website"
                    className="h-12"
                    value={form.website}
                    onChange={(e) => set("website", e.target.value)}
                    placeholder={linkHint(form.sources)}
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    autoComplete="url"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact">
                    Telegram or WhatsApp <span className="font-normal text-oz-faint">(optional)</span>
                  </Label>
                  <Input
                    id="contact"
                    className="h-12"
                    value={form.contact}
                    onChange={(e) => set("contact", e.target.value)}
                    placeholder="@username or +91 98765 43210"
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                  <p className="text-[13px] text-oz-faint">Only our team sees this, to reach you about payouts and better offers.</p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button type="button" variant="ghost" className="h-12 shrink-0 rounded-full px-4 text-oz-body hover:text-oz-ink" onClick={() => setStep(1)} disabled={loading}>
                    <ArrowLeft /> Back
                  </Button>
                  <Button type="submit" variant="bright" className="h-12 flex-1 rounded-full text-[16px] font-semibold" disabled={loading}>
                    {loading && <Loader2 className="animate-spin" />}
                    {loading ? "Opening your panel…" : "Open my panel"}
                  </Button>
                </div>
                <p className="text-center text-[13px] leading-relaxed text-oz-faint">
                  By continuing you agree to our{" "}
                  <Link href="/terms" className="text-oz-muted underline-offset-4 hover:underline">
                    Terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/privacy" className="text-oz-muted underline-offset-4 hover:underline">
                    Privacy policy
                  </Link>
                  . You can change all of this later in your profile.
                </p>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Perks on phones, under the form */}
      {!done && (
        <ul className="grid grid-cols-2 gap-2.5 lg:hidden">
          {perks.slice(0, 4).map(({ icon: Icon, title }) => (
            <li key={title} className="rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-3.5">
              <Icon className="h-[18px] w-[18px] text-pz-soft" />
              <p className="mt-2 text-[14px] font-medium leading-snug text-oz-ink">{title}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Welcome({ id, name, referralRate, onOpen }: { id: string; name: string; referralRate: number; onOpen: () => void }) {
  const [opening, setOpening] = useState(false)
  const first = name.trim().split(/\s+/)[0] || "there"
  const steps = [
    { icon: LayoutGrid, title: "Pick your first offers", text: "Copy a tracking link or add an offerwall to your app or site." },
    { icon: BarChart3, title: "Watch it live", text: "Clicks and conversions show up in Reports as they happen." },
    referralRate > 0
      ? { icon: Share2, title: "Invite other publishers", text: `Earn ${pct(referralRate)} of what they make, from Rewards → Invite & earn.` }
      : { icon: Wallet, title: "Get paid", text: "Add your payout method in Wallet." },
  ]
  return (
    <div className="portal-enter relative p-6 text-center sm:p-8">
      <span className="relative mx-auto flex h-16 w-16 items-center justify-center">
        <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-oz-good/20 [animation-iteration-count:2]" />
        <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[linear-gradient(135deg,#34D399,#7BD8A8)] text-oz-on-ink shadow-[0_12px_40px_-10px_rgba(52,211,153,0.6)]">
          <Check className="h-8 w-8" strokeWidth={3} />
        </span>
      </span>
      <h2 className="mt-5 font-display text-[30px] tracking-[-0.01em] text-oz-ink">You&apos;re in, {first}!</h2>
      {id && (
        <p className="mt-1.5 text-[15px] text-oz-muted">
          Your publisher ID is <b className="font-semibold text-oz-ink">#{id}</b>
        </p>
      )}
      <ol className="mt-6 space-y-3 text-left">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex items-start gap-3 rounded-2xl border border-oz-ink/[0.07] bg-oz-ink/[0.03] p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-oz-ink/[0.06] text-pz-soft">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block text-[15px] font-medium text-oz-ink">
                {i + 1}. {title}
              </span>
              <span className="block text-[13.5px] leading-relaxed text-oz-muted">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="bright"
        className="mt-6 h-12 w-full rounded-full text-[16px] font-semibold"
        disabled={opening}
        onClick={() => {
          setOpening(true)
          onOpen()
        }}
      >
        {opening ? <Loader2 className="animate-spin" /> : null}
        Open my panel <ArrowRight />
      </Button>
    </div>
  )
}
