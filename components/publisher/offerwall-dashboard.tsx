"use client"

import { LocalTime } from "@/components/shared/local-time"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { updateOfferwall, regenerateApiKey, testOfferwallPostback } from "@/app/actions/offerwall"
import type { Offerwall } from "@/lib/db/schema"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { EmptyNote, Label as CardLabel, MetricStrip, StatusChip, Surface } from "@/components/publisher/studio"
import { ColorField, ThemeField, WallPreview } from "@/components/publisher/wall-preview"
import { cn } from "@/lib/utils"
import { Copy, RefreshCw, MousePointerClick, CheckCircle2, ExternalLink, ArrowLeft, Webhook, AlertCircle } from "lucide-react"

interface OfferwallDashboardProps {
  offerwall: Offerwall
  stats: {
    totalImpressions: number
    totalClicks: number
    totalConversions: number
    recentActivity: Array<{
      id: number
      externalUserId: string
      status: string
      pointsAwarded: number | null
      createdAt: Date
    }>
  } | null
}

export function OfferwallDashboard({ offerwall, stats }: OfferwallDashboardProps) {
  const router = useRouter()
  const [section, setSection] = useState<"look" | "embed" | "postback" | "activity">("look")
  const [loading, setLoading] = useState(false)
  const [testingPostback, setTestingPostback] = useState(false)
  const [testResult, setTestResult] = useState<{
    status: string
    response: string
    url: string | null
    parameters: Record<string, string | number>
  } | null>(null)
  const [settings, setSettings] = useState({
    name: offerwall.name,
    pointsPerDollar: offerwall.pointsPerDollar,
    currencyName: offerwall.currencyName || "Points",
    publisherCutPercent: parseFloat(offerwall.publisherCutPercent?.toString() || "0"),
    primaryColor: offerwall.primaryColor || "#10b981",
    theme: offerwall.theme || "dark",
    isActive: offerwall.isActive,
    postbackUrl: (offerwall as any).postbackUrl || "",
    userPayoutPercent: parseFloat((offerwall as any).userPayoutPercent?.toString() || "80"),
  })

  // Same value on the server and the first client render (avoids a hydration
  // mismatch), then switch to the real origin once mounted.
  const [origin, setOrigin] = useState('https://offerzoro.com')
  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])
  // The offerwall renders at /offerwall/{apiKey}/{userId} (path-based, not a query param)
  const offerwallBase = `${origin}/offerwall/${offerwall.apiKey}`

  async function handleSave() {
    setLoading(true)
    try {
      await updateOfferwall(offerwall.id, settings)
      toast.success("Settings saved!")
      router.refresh()
    } catch (error) {
      toast.error("Failed to save settings")
    } finally {
      setLoading(false)
    }
  }

  const [confirmRegen, setConfirmRegen] = useState(false)

  async function handleRegenerateKey() {
    // Two taps instead of a browser pop-up: the first arms it, the second confirms.
    if (!confirmRegen) {
      setConfirmRegen(true)
      toast("Tap regenerate again to confirm", { description: "Your current key and embed links will stop working." })
      window.setTimeout(() => setConfirmRegen(false), 5000)
      return
    }
    setConfirmRegen(false)
    setLoading(true)
    try {
      await regenerateApiKey(offerwall.id)
      toast.success("API key regenerated!")
      router.refresh()
    } catch (error) {
      toast.error("Failed to regenerate API key")
    } finally {
      setLoading(false)
    }
  }

  function copyToClipboard(text: string, label: string) {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied!`)
  }

  async function handleTestPostback() {
    setTestingPostback(true)
    setTestResult(null)
    try {
      const result = await testOfferwallPostback(offerwall.id)
      setTestResult(result)
      if (result.status === "sent") toast.success("Test postback sent")
      else toast.error(`Postback returned ${result.response}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to test postback")
    } finally {
      setTestingPostback(false)
    }
  }

  const integrationCode = `<!-- OfferZoro Offerwall Widget -->
<div id="offerzoro-offerwall"></div>
<scr` + `ipt>
  (function() {
    var iframe = document.createElement('iframe');
    // Replace YOUR_USER_ID with your logged-in user's unique ID
    iframe.src = '${offerwallBase}/YOUR_USER_ID';
    iframe.style.width = '100%';
    iframe.style.height = '600px';
    iframe.style.border = 'none';
    iframe.style.borderRadius = '12px';
    document.getElementById('offerzoro-offerwall').appendChild(iframe);
  })();
</scr` + `ipt>`

  const apiExample = `// Fetch user rewards status
fetch('${origin}/api/offerwall/rewards?api_key=${offerwall.apiKey}&user_id=YOUR_USER_ID')
  .then(res => res.json())
  .then(data => {
    console.log('Total ${(offerwall.currencyName || 'Points').toLowerCase()}:', data.totalPoints);
    console.log('Completed offers:', data.completedOffers);
  });`

  const exampleEarned = 10 * (1 - settings.publisherCutPercent / 100)
  const exampleReward = Math.round(exampleEarned * (settings.userPayoutPercent / 100) * settings.pointsPerDollar)
  const ctr = (stats?.totalImpressions || 0) > 0 ? ((stats?.totalClicks || 0) / (stats?.totalImpressions || 1)) * 100 : 0
  const SECTIONS = [
    { id: "look", label: "Look & rewards", short: "Look" },
    { id: "embed", label: "Embed", short: "Embed" },
    { id: "postback", label: "Postback", short: "Postback" },
    { id: "activity", label: "Activity", short: "Activity" },
  ] as const

  return (
    <div className="space-y-6 sm:space-y-7">
      <div>
        <Link href="/publisher/offerwall" className="inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[13px] font-medium text-white/50 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Offerwalls
        </Link>
        <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="min-w-0 break-words font-display text-[27px] font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-[32px]">{offerwall.name}</h1>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium",
                  offerwall.isActive ? "bg-[#10B981]/15 text-[#3DDC97]" : "bg-white/[0.06] text-white/55",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", offerwall.isActive ? "bg-[#3DDC97]" : "bg-white/40")} />
                {offerwall.isActive ? "Live" : "Paused"}
              </span>
            </div>
            <p className="mt-2 text-[14.5px] text-white/55">
              $1 = {settings.pointsPerDollar.toLocaleString("en-US")} {settings.currencyName || "Points"} · users get {settings.userPayoutPercent}% of your earnings
            </p>
          </div>
          <Button asChild variant="frost" className="h-10 w-fit rounded-full px-4">
            <a href={`${offerwallBase}/demo_user`} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Open wall
            </a>
          </Button>
        </div>
      </div>

      <MetricStrip
        items={[
          { label: "Views", value: (stats?.totalImpressions || 0).toLocaleString("en-US") },
          { label: "Clicks", value: (stats?.totalClicks || 0).toLocaleString("en-US"), note: `${ctr.toFixed(1)}% of views` },
          { label: "Conversions", value: (stats?.totalConversions || 0).toLocaleString("en-US"), tone: "good" },
          { label: `${settings.currencyName || "Points"} per $1`, value: settings.pointsPerDollar.toLocaleString("en-US"), tone: "brand" },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div>
            <div role="tablist" aria-label="Offerwall sections" className="grid w-full grid-cols-4 rounded-full border border-white/[0.08] bg-white/[0.03] p-1 sm:inline-flex sm:w-auto">
              {SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={section === sec.id}
                  onClick={() => setSection(sec.id)}
                  className={cn(
                    "whitespace-nowrap rounded-full px-2 py-1.5 text-[13.5px] font-medium transition-colors sm:px-4",
                    section === sec.id ? "bg-white text-[#07080C]" : "text-white/60 hover:text-white",
                  )}
                >
                  <span className="sm:hidden">{sec.short}</span>
                  <span className="hidden sm:inline">{sec.label}</span>
                </button>
              ))}
            </div>
          </div>

          {section === "look" && (
            <Surface className="space-y-5 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div>
                  <p className="text-[14.5px] font-medium text-white">Wall is {settings.isActive ? "live" : "paused"}</p>
                  <p className="text-[12.5px] text-white/45">Paused walls show your users no offers.</p>
                </div>
                <Switch checked={settings.isActive} onCheckedChange={(checked) => setSettings({ ...settings, isActive: checked })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="ow-name">Offerwall name</Label>
                  <Input id="ow-name" value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ow-currency">Currency name</Label>
                  <Input
                    id="ow-currency"
                    value={settings.currencyName}
                    onChange={(e) => setSettings({ ...settings, currencyName: e.target.value })}
                    placeholder="Points"
                    maxLength={20}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ow-rate">{settings.currencyName || "Points"} per $1</Label>
                  <Input
                    id="ow-rate"
                    type="number"
                    value={settings.pointsPerDollar}
                    onChange={(e) => setSettings({ ...settings, pointsPerDollar: parseInt(e.target.value) || 100 })}
                    min={1}
                    max={1000000}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ow-cut">Wall fee (%)</Label>
                  <Input
                    id="ow-cut"
                    type="number"
                    value={settings.publisherCutPercent}
                    onChange={(e) => setSettings({ ...settings, publisherCutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                    min={0}
                    max={100}
                    step={1}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ow-share">User reward (%)</Label>
                  <Input
                    id="ow-share"
                    type="number"
                    value={settings.userPayoutPercent}
                    onChange={(e) => setSettings({ ...settings, userPayoutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 80)) })}
                    min={0}
                    max={100}
                    step={1}
                  />
                </div>
              </div>
              <p className="rounded-2xl bg-white/[0.03] px-4 py-3 text-[12.5px] leading-relaxed text-white/50">
                Example: an offer pays you $10.00.
                {settings.publisherCutPercent > 0
                  ? ` After the ${settings.publisherCutPercent}% wall fee you earn $${exampleEarned.toFixed(2)}.`
                  : " With no wall fee you keep all of it."}{" "}
                Your users get {settings.userPayoutPercent}% of that: {exampleReward.toLocaleString("en-US")} {settings.currencyName || "Points"}.
              </p>
              <div className="space-y-2">
                <Label>Accent colour</Label>
                <ColorField value={settings.primaryColor} onChange={(v) => setSettings({ ...settings, primaryColor: v })} />
              </div>
              <div className="space-y-2">
                <Label>Theme</Label>
                <ThemeField value={settings.theme} onChange={(v) => setSettings({ ...settings, theme: v })} />
              </div>
              <Button onClick={handleSave} disabled={loading} variant="bright" className="h-12 w-full rounded-full text-[15px] font-semibold">
                {loading ? "Saving…" : "Save changes"}
              </Button>
            </Surface>
          )}

          {section === "embed" && (
            <div className="space-y-4">
              <Surface className="p-5 sm:p-6">
                <CardLabel>Wall link</CardLabel>
                <p className="mt-1.5 text-[13px] text-white/50">Open it in a WebView or new tab with each user&apos;s ID at the end.</p>
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/[0.07] p-1.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-white/90">{offerwallBase}/YOUR_USER_ID</code>
                  <Button variant="bright" size="sm" className="h-9 shrink-0 rounded-full px-4 font-semibold" onClick={() => copyToClipboard(`${offerwallBase}/YOUR_USER_ID`, "Wall link")}>
                    <Copy /> Copy
                  </Button>
                </div>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <CardLabel>API key</CardLabel>
                  <button
                    type="button"
                    onClick={handleRegenerateKey}
                    disabled={loading}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors disabled:opacity-50",
                      confirmRegen ? "bg-[#EF4444]/15 text-[#FF8080]" : "text-white/55 hover:bg-white/[0.05] hover:text-white",
                    )}
                    aria-label={confirmRegen ? "Confirm regenerate API key" : "Regenerate API key"}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {confirmRegen ? "Tap again to confirm" : "Regenerate"}
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-white/85">{offerwall.apiKey}</code>
                  <Button variant="frost" size="icon-sm" className="h-9 w-9 shrink-0 rounded-full" onClick={() => copyToClipboard(offerwall.apiKey, "API key")} aria-label="Copy API key">
                    <Copy />
                  </Button>
                </div>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <CardLabel>Embed code</CardLabel>
                  <button type="button" onClick={() => copyToClipboard(integrationCode, "Embed code")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/50">
                  Replace YOUR_USER_ID with your user&apos;s ID. Add <code className="font-mono text-white/75">?sub1=…</code> (to sub5) and those values come back in your postback.
                </p>
                <pre className="mt-3 max-h-72 overflow-auto rounded-2xl border border-white/[0.06] bg-[#05060A] p-4 font-mono text-[12px] leading-relaxed text-white/75">
                  <code>{integrationCode}</code>
                </pre>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <CardLabel>Rewards API</CardLabel>
                  <button type="button" onClick={() => copyToClipboard(apiExample, "API example")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1.5 text-[13px] text-white/50">Read a user&apos;s reward status from your backend.</p>
                <pre className="mt-3 overflow-auto rounded-2xl border border-white/[0.06] bg-[#05060A] p-4 font-mono text-[12px] leading-relaxed text-white/75">
                  <code>{apiExample}</code>
                </pre>
              </Surface>
            </div>
          )}

          {section === "postback" && (
            <Surface className="space-y-5 p-5 sm:p-6">
              <div className="flex gap-3 rounded-2xl border border-[#F6C454]/25 bg-[#F59E0B]/[0.07] p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F6C454]" />
                <p className="text-[13px] leading-relaxed text-white/70">
                  When a user completes an offer, we call your URL with the reward to give. Your server then credits that user.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ow-postback">Postback URL</Label>
                <Input
                  id="ow-postback"
                  value={settings.postbackUrl}
                  onChange={(e) => setSettings({ ...settings, postbackUrl: e.target.value })}
                  placeholder="https://yoursite.com/api/offerwall/postback"
                  className="font-mono text-sm"
                />
                <p className="text-[12.5px] text-white/45">Must be HTTPS and reachable from the internet.</p>
              </div>
              <div>
                <CardLabel>Macros</CardLabel>
                <dl className="mt-3 overflow-hidden rounded-2xl border border-white/[0.07]">
                  {[
                    { macro: "{click_id}", desc: "Unique click identifier" },
                    { macro: "{user_id}", desc: "Your end-user's ID (the value you put in the embed URL)" },
                    { macro: "{offer_id}", desc: "Offer ID" },
                    { macro: "{offer_name}", desc: "Offer name" },
                    { macro: "{user_reward}", desc: `Reward to credit the user, in ${settings.currencyName || "Points"} (NOT dollars)` },
                    { macro: "{points}", desc: `Alias of {user_reward} — the same ${(settings.currencyName || "Points").toLowerCase()} amount` },
                    { macro: "{payout}", desc: "Your net payout for this conversion, in dollars" },
                    { macro: "{currency}", desc: `Your reward unit name (e.g. ${settings.currencyName || "Points"})` },
                    { macro: "{status}", desc: "Conversion status (e.g. 'confirmed')" },
                    { macro: "{txn_id}", desc: "Transaction ID (also available as {transaction_id})" },
                    { macro: "{sub1}", desc: "Your passthrough sub ID (also {sub2}, {sub3})" },
                  ].map((item, i) => (
                    <div key={item.macro} className={cn("grid grid-cols-[minmax(0,130px)_minmax(0,1fr)] gap-3 px-4 py-2.5", i > 0 && "border-t border-white/[0.06]")}>
                      <dt>
                        <button type="button" onClick={() => copyToClipboard(item.macro, item.macro)} className="font-mono text-[12.5px] font-medium text-[#C2B6FF] hover:text-white">
                          {item.macro}
                        </button>
                      </dt>
                      <dd className="text-[13px] text-white/55">{item.desc}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="rounded-2xl bg-white/[0.03] p-4">
                <p className="text-[13px] font-medium text-white">Example</p>
                <code className="mt-2 block break-all font-mono text-[12px] text-white/60">
                  {"https://yoursite.com/api/credit?user_id={user_id}&reward={user_reward}&currency={currency}&txn={transaction_id}&status={status}"}
                </code>
                <p className="mt-3 text-[12.5px] leading-relaxed text-white/45">
                  We call it once per conversion with the macros filled in.{" "}
                  <span className="text-white/70">
                    {"{user_reward}"} is a {(settings.currencyName || "Points").toLowerCase()} amount, not dollars
                  </span>: credit it as it is.
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.07] p-4">
                <p className="text-[14px] font-medium text-white">Test your postback</p>
                <p className="mt-0.5 text-[12.5px] text-white/45">Sends a real request to the saved URL with sample values. It doesn&apos;t create a conversion or reward.</p>
                <Button
                  type="button"
                  variant="frost"
                  onClick={handleTestPostback}
                  disabled={testingPostback || !settings.postbackUrl.trim()}
                  className="mt-3 h-10 w-full rounded-full"
                >
                  <Webhook /> {testingPostback ? "Sending test…" : "Send test postback"}
                </Button>
                {testResult ? (
                  <div className="mt-3 space-y-3 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-white">{testResult.status === "sent" ? "Delivered" : "Request failed"}</span>
                      <StatusChip status={testResult.status === "sent" ? "sent" : "failed"} />
                    </div>
                    <p className="text-white/55">{testResult.response}</p>
                    {testResult.url ? <p className="break-all rounded-xl bg-[#05060A] p-2.5 font-mono text-white/60">{testResult.url}</p> : null}
                    <div>
                      <p className="mb-1 font-medium text-white/70">Parameters sent</p>
                      <pre className="max-h-48 overflow-auto rounded-xl bg-[#05060A] p-2.5 font-mono text-white/60">{JSON.stringify(testResult.parameters, null, 2)}</pre>
                    </div>
                  </div>
                ) : null}
              </div>
              <Button onClick={handleSave} disabled={loading} variant="bright" className="h-12 w-full rounded-full text-[15px] font-semibold">
                {loading ? "Saving…" : "Save postback"}
              </Button>
            </Surface>
          )}

          {section === "activity" && (
            <Surface className="overflow-hidden">
              <div className="p-5 pb-3 sm:p-6 sm:pb-3">
                <CardLabel>Recent activity</CardLabel>
                <p className="mt-1.5 text-[13px] text-white/50">Latest clicks and conversions on this wall.</p>
              </div>
              {stats?.recentActivity && stats.recentActivity.length > 0 ? (
                <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                  {stats.recentActivity.map((activity) => {
                    const converted = activity.status === "converted"
                    return (
                      <li key={activity.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", converted ? "bg-[#10B981]/15 text-[#3DDC97]" : "bg-white/[0.06] text-white/55")}>
                          {converted ? <CheckCircle2 className="h-4 w-4" /> : <MousePointerClick className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-[13px] text-white">{activity.externalUserId}</p>
                          <p className="text-[12px] text-white/45">
                            <LocalTime value={activity.createdAt} mode="short" />
                          </p>
                        </div>
                        <div className="text-right">
                          <StatusChip status={converted ? "approved" : activity.status} />
                          {activity.pointsAwarded ? (
                            <p className="mt-1 text-[12.5px] font-medium text-[#3DDC97]">
                              +{activity.pointsAwarded} {settings.currencyName.toLowerCase()}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyNote icon={MousePointerClick} title="No activity yet" text="Share your wall link to start tracking clicks and rewards." />
              )}
            </Surface>
          )}
        </div>

        <div className={cn("lg:col-span-5", section !== "look" && "hidden lg:block")}>
          <div className="lg:sticky lg:top-24">
            <Surface className="overflow-hidden p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <CardLabel>Preview</CardLabel>
                <span className="text-[12px] text-white/35">{section === "look" ? "Updates as you edit" : "Your saved look"}</span>
              </div>
              <WallPreview
                className="mt-5"
                name={settings.name}
                currency={settings.currencyName}
                color={settings.primaryColor}
                theme={settings.theme}
                pointsPerDollar={settings.pointsPerDollar}
                userShare={((100 - settings.publisherCutPercent) * settings.userPayoutPercent) / 100}
              />
            </Surface>
          </div>
        </div>
      </div>
    </div>
  )
}
