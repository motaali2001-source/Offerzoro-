"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Check, ChevronDown, Copy, ExternalLink, Globe2, Monitor, Smartphone, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OfferIcon } from "@/components/home/offer-icon"
import { EmptyNote, Label, MetricStrip, Surface } from "@/components/publisher/studio"
import type { SmartPreviewRow, SmartStats } from "@/lib/smart-link"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const COUNTRIES = ["US", "GB", "CA", "AU", "DE", "FR", "IT", "ES", "NL", "SE", "BR", "MX", "IN", "ID", "PH", "TR", "JP", "KR", "ZA", "NG"]
const DEVICES = [
  { id: "android", label: "Android", icon: Smartphone },
  { id: "ios", label: "iOS", icon: Smartphone },
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "any", label: "Any", icon: Globe2 },
] as const
type DeviceId = (typeof DEVICES)[number]["id"]

// Three series hues checked for colour-blind separation on the dark surface.
const SHARE_COLORS = ["#8C70FF", "#1FA9D6", "#E25AA6"]

export function SmartLinkPanel({ url, stats, initialPreview }: { url: string; stats: SmartStats; initialPreview: SmartPreviewRow[] }) {
  const [copied, setCopied] = useState(false)
  const [showOptions, setShowOptions] = useState(false)
  const [subs, setSubs] = useState(["", "", "", "", ""])
  const [clickParam, setClickParam] = useState("")
  const [fallback, setFallback] = useState("")
  const [country, setCountry] = useState("US")
  const [device, setDevice] = useState<DeviceId>("android")
  const [preview, setPreview] = useState(initialPreview)
  const [loading, setLoading] = useState(false)
  const first = useRef(true)
  const names = useMemo(() => new Intl.DisplayNames(["en"], { type: "region" }), [])

  const finalUrl = useMemo(() => {
    const u = new URL(url)
    if (clickParam.trim()) u.searchParams.set("click_id", clickParam.trim())
    subs.forEach((v, i) => v.trim() && u.searchParams.set(`sub${i + 1}`, v.trim()))
    if (fallback.trim()) u.searchParams.set("fallback", fallback.trim())
    // Keep macros like {clickid} readable in the copied link.
    return u.toString().replace(/%7B/gi, "{").replace(/%7D/gi, "}")
  }, [url, subs, clickParam, fallback])

  useEffect(() => {
    // The server already rendered the first preview (US, Android).
    if (first.current) {
      first.current = false
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    fetch(`/api/publisher/smart-link?country=${country}&device=${device}`, { cache: "no-store", signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ preview?: SmartPreviewRow[] }>) : { preview: [] }))
      .then((r) => {
        setPreview(r.preview ?? [])
        setLoading(false)
      })
      .catch((e) => {
        if ((e as Error).name === "AbortError") return
        setPreview([])
        setLoading(false)
      })
    return () => ctrl.abort()
  }, [country, device])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(finalUrl)
      setCopied(true)
      toast.success("Smart link copied")
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.")
    }
  }

  const fallbackOk = !fallback.trim() || /^https?:\/\/\S+$/i.test(fallback.trim())

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* The link */}
      <section className="mn-edge relative overflow-hidden rounded-[26px] bg-[linear-gradient(160deg,rgba(124,92,255,0.18),rgba(14,15,23,0.9)_55%)] p-5 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(140,112,255,0.4),transparent)]" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/60">Your smart link</p>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center rounded-2xl border border-white/10 bg-[#05060A]/70 px-4 py-3.5">
              <code className="min-w-0 flex-1 break-all font-mono text-[13px] leading-relaxed text-white sm:truncate sm:break-normal">{finalUrl}</code>
            </div>
            <div className="flex gap-2">
              <Button variant="bright" onClick={copy} className="h-12 flex-1 rounded-full px-6 text-[14.5px] font-semibold sm:flex-none">
                {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}
              </Button>
              <Button asChild variant="frost" size="icon-lg" className="h-12 w-12 shrink-0 rounded-full" aria-label="Open the smart link to test it">
                <a href={finalUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink />
                </a>
              </Button>
            </div>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-white/55">
            Put it in your app, site, bio or ads. Each visitor goes to the offer most likely to earn you the most in their country and on their device. Conversions,
            payouts and your postback work exactly like your offer links.
          </p>

          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#C2B6FF] hover:text-white"
            aria-expanded={showOptions}
          >
            Sub IDs, click ID and fallback
            <ChevronDown className={cn("h-4 w-4 transition-transform", showOptions && "rotate-180")} />
          </button>
          {showOptions && (
            <div className="mt-4 grid gap-3 rounded-2xl border border-white/[0.07] bg-[#05060A]/50 p-4 sm:grid-cols-2">
              <Field label="Your click ID" hint="Comes back as {click_id} in your postback" value={clickParam} onChange={setClickParam} placeholder="{clickid}" />
              {subs.map((v, i) => (
                <Field
                  key={i}
                  label={`Sub ID ${i + 1}`}
                  hint={i === 0 ? "e.g. traffic source or campaign" : undefined}
                  value={v}
                  onChange={(next) => setSubs((prev) => prev.map((p, j) => (j === i ? next : p)))}
                  placeholder={["source", "campaign", "placement", "creative", "anything"][i]}
                />
              ))}
              <div className="sm:col-span-2">
                <Field
                  label="Fallback URL"
                  hint="Where visitors go if no offer fits their country or device"
                  value={fallback}
                  onChange={setFallback}
                  placeholder="https://your-site.com"
                  invalid={!fallbackOk}
                />
              </div>
              {(clickParam || subs.some(Boolean) || fallback) && (
                <button
                  type="button"
                  onClick={() => {
                    setClickParam("")
                    setSubs(["", "", "", "", ""])
                    setFallback("")
                  }}
                  className="inline-flex w-fit items-center gap-1 text-[12.5px] text-white/50 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" /> Clear all
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <MetricStrip
        items={[
          { label: "Clicks · 30 days", value: stats.clicks.toLocaleString("en-US") },
          { label: "Conversions", value: stats.conversions.toLocaleString("en-US"), tone: "good" },
          { label: "Earned", value: formatMoney(stats.earnings), tone: "brand" },
          { label: "EPC", value: formatMoney(stats.epc), note: "earnings per click" },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Preview */}
        <Surface className="p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Label>Where it sends visitors</Label>
              <p className="mt-1.5 text-[16px] font-semibold tracking-[-0.015em] text-white">Try a country and device</p>
            </div>
            <label className="relative">
              <span className="sr-only">Country</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-10 appearance-none rounded-full border border-white/10 bg-white/[0.04] py-0 pl-4 pr-9 text-[14px] text-white outline-none focus:border-[#8C70FF]"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c} className="bg-[#0E0F17]">
                    {names.of(c) || c}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            </label>
          </div>
          <div role="tablist" aria-label="Device" className="mt-4 grid grid-cols-4 rounded-full border border-white/[0.08] bg-white/[0.03] p-1">
            {DEVICES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={device === d.id}
                onClick={() => setDevice(d.id)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] font-medium transition-colors",
                  device === d.id ? "bg-white text-[#07080C]" : "text-white/60 hover:text-white",
                )}
              >
                <d.icon className="hidden h-3.5 w-3.5 sm:block" />
                {d.label}
              </button>
            ))}
          </div>

          <div className={cn("mt-5 transition-opacity", loading && "opacity-50")}>
            {preview.length === 0 ? (
              <EmptyNote icon={Globe2} title="No offers here yet" text="Visitors from this country on this device go to your fallback URL, or see a short notice." />
            ) : (
              <>
                <div className="flex h-2.5 gap-[2px]" aria-hidden="true">
                  {preview.map((p, i) => (
                    <span key={p.id} style={{ width: `${p.share * 100}%`, background: SHARE_COLORS[i] }} className="h-full rounded-[2px] first:rounded-l-full last:rounded-r-full" />
                  ))}
                </div>
                <ul className="mt-4 space-y-2">
                  {preview.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 sm:gap-3">
                      <span className="flex w-[46px] shrink-0 items-center gap-1.5 sm:w-[52px] sm:gap-2">
                        <span aria-hidden="true" className="h-5 w-1 rounded-full" style={{ background: SHARE_COLORS[i] }} />
                        <span className="font-display text-[14.5px] font-semibold tabular-nums text-white sm:text-[15px]">{Math.round(p.share * 100)}%</span>
                      </span>
                      <OfferIcon src={p.image} name={p.name} className="h-9 w-9 shrink-0 rounded-[10px] text-[13px] ring-1 ring-white/10 sm:h-10 sm:w-10 sm:rounded-[11px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-white">{p.name}</span>
                        <span className="block truncate text-[12px] text-white/45">
                          EPC {formatMoney(p.epc)}
                          <span className="hidden capitalize sm:inline"> · {p.category}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[14px] font-semibold tabular-nums text-[#3DDC97]">{formatMoney(p.payout)}</span>
                        <span className="hidden text-[11px] text-white/35 sm:block">per conversion</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12px] leading-relaxed text-white/40">
                  The best three share the traffic, so one offer&apos;s cap or pause never stops your earnings. Rankings update as offers and payouts change.
                </p>
              </>
            )}
          </div>
        </Surface>

        {/* How + top offers */}
        <div className="space-y-5 lg:col-span-5">
          <Surface className="p-5 sm:p-6">
            <Label>How it picks</Label>
            <ol className="mt-4 space-y-4">
              {[
                ["Reads the visitor", "Country from their IP, and Android, iOS or desktop from their browser."],
                ["Ranks live offers", "Only offers that accept that country and device, ranked by what you earn per click."],
                ["Shares the traffic", "60% to the best, 25% and 15% to the next two. Every click is tracked as yours."],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="mn-outline-num w-7 shrink-0 font-display text-[22px] font-semibold leading-none">{i + 1}</span>
                  <span>
                    <span className="block text-[14px] font-medium text-white">{title}</span>
                    <span className="block text-[13px] leading-relaxed text-white/50">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Surface>

          <Surface className="p-5 sm:p-6">
            <Label>Top offers from your smart link</Label>
            {stats.topOffers.length === 0 ? (
              <p className="mt-3 text-[13.5px] leading-relaxed text-white/50">Once visitors use your smart link, the offers that earned you the most show up here.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/[0.06]">
                {stats.topOffers.map((o) => (
                  <li key={o.name} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] text-white">{o.name}</span>
                      <span className="block text-[12px] text-white/40">
                        {o.clicks.toLocaleString("en-US")} clicks · {o.conversions.toLocaleString("en-US")} conversions
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#3DDC97]">{formatMoney(o.earnings)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Surface>
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  invalid,
}: {
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  invalid?: boolean
}) {
  return (
    <label className="block">
      <span className="text-[12.5px] font-medium text-white/70">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        spellCheck={false}
        className={cn(
          "mt-1.5 h-10 w-full rounded-xl border bg-white/[0.04] px-3 font-mono text-[13px] text-white outline-none placeholder:text-white/25 focus:ring-4 focus:ring-[#7C5CFF]/20",
          invalid ? "border-[#EF4444]/60" : "border-white/10 focus:border-[#8C70FF]",
        )}
      />
      {hint && <span className={cn("mt-1 block text-[11.5px]", invalid ? "text-[#FF8080]" : "text-white/35")}>{invalid ? "Use a full http(s):// address" : hint}</span>}
    </label>
  )
}
