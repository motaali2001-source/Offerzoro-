"use client"

import { REWARD_MACROS } from "@/lib/postback/macros"
import { PostbackSecretKey } from "@/components/publisher/postback-secret-key"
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
import { Copy, RefreshCw, MousePointerClick, CheckCircle2, ExternalLink, ArrowLeft, Webhook, AlertCircle, Check, Clock, Globe, Lock, MessageCircle, MonitorSmartphone, ShieldAlert, Smartphone } from "lucide-react"
import type { WallReview, WallRules } from "@/lib/ops/wall-rules"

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
  review?: WallReview
  rules?: WallRules
  /** Platform picked in the setup studio (?setup=…). */
  setup?: string
}

const PLATFORMS = [
  { id: "web", label: "Website", icon: Globe },
  { id: "android", label: "Android", icon: Smartphone },
  { id: "ios", label: "iOS", icon: MonitorSmartphone },
  { id: "bot", label: "Bot", icon: MessageCircle },
] as const

export function OfferwallDashboard({ offerwall, stats, review = null, rules, setup }: OfferwallDashboardProps) {
  const locked = !!review && review.status !== "approved"
  // Fresh from the setup studio: open the integration for the chosen platform.
  const fromSetup = PLATFORMS.find((p) => p.id === setup)?.id
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]["id"]>(fromSetup ?? "web")
  const router = useRouter()
  const [section, setSection] = useState<"look" | "embed" | "postback" | "activity">(setup ? "embed" : "look")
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
      toast.success("Settings saved")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save settings")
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

  const unitName = settings.currencyName || "Points"
  // What a user gets for each $1 an offer pays you, after the wall fee.
  const perDollar = Math.round(settings.pointsPerDollar * (1 - settings.publisherCutPercent / 100) * (settings.userPayoutPercent / 100) * 100) / 100
  const offersApiExample = `// Offers for one user, rewards already in ${unitName}
fetch('${origin}/api/v1/offers?api_key=${offerwall.apiKey}&user_id=YOUR_USER_ID&device=android')
  .then(res => res.json())
  .then(data => {
    for (const offer of data.offers) {
      // offer.payout_usd: what you earn
      // offer.points:     what your user gets (${unitName})
      // offer.click_url:  open it on the user's device to start the offer
      console.log(offer.name, offer.points, '${unitName.toLowerCase()}')
    }
  });`

  const apiExample = `// Fetch user rewards status
fetch('${origin}/api/offerwall/rewards?api_key=${offerwall.apiKey}&user_id=YOUR_USER_ID')
  .then(res => res.json())
  .then(data => {
    console.log('Total ${(offerwall.currencyName || 'Points').toLowerCase()}:', data.totalPoints);
    console.log('Completed offers:', data.completedOffers);
  });`

  const snippets: Record<(typeof PLATFORMS)[number]["id"], { title: string; hint: string; code: string }> = {
    web: { title: "Embed code", hint: "Paste it where the wall should appear and replace YOUR_USER_ID with your signed-in user's ID.", code: integrationCode },
    android: {
      title: "Android (Kotlin)",
      hint: "Open the wall in a WebView with your user's ID.",
      code: [
        "// Open the offerwall for the signed-in user",
        'val url = "' + offerwallBase + '/" + Uri.encode(userId)',
        "val webView = WebView(this).apply {",
        "    settings.javaScriptEnabled = true",
        "    settings.domStorageEnabled = true",
        "    webViewClient = WebViewClient()",
        "    loadUrl(url)",
        "}",
        "setContentView(webView)",
      ].join("\n"),
    },
    ios: {
      title: "iOS (Swift)",
      hint: "Open the wall in a WKWebView with your user's ID.",
      code: [
        "import WebKit",
        "",
        'let id = userId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? ""',
        'let url = URL(string: "' + offerwallBase + '/\\(id)")!',
        "let webView = WKWebView(frame: view.bounds)",
        "webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]",
        "view.addSubview(webView)",
        "webView.load(URLRequest(url: url))",
      ].join("\n"),
    },
    bot: {
      title: "Telegram / Discord bot",
      hint: "Send each user a button with their own wall link (Telegram example with Telegraf).",
      code: [
        "bot.command('earn', (ctx) => {",
        "  const url = '" + offerwallBase + "/' + encodeURIComponent(ctx.from.id)",
        "  return ctx.reply('Complete offers and earn " + (settings.currencyName || "Points").toLowerCase() + " 👇', {",
        "    reply_markup: { inline_keyboard: [[{ text: 'Open offerwall', url }]] },",
        "  })",
        "})",
      ].join("\n"),
    },
  }
  const snippet = snippets[platform]

  const steps = [
    ...(review ? [{ label: "Approved by our team", done: review.status === "approved", go: "look" as const }] : []),
    { label: "Reward URL saved", done: !!(offerwall as { postbackUrl?: string | null }).postbackUrl, go: "postback" as const },
    { label: "Added to your app or site", done: (stats?.totalImpressions || 0) > 0, go: "embed" as const },
    { label: "First click", done: (stats?.totalClicks || 0) > 0, go: "embed" as const },
    { label: "First conversion", done: (stats?.totalConversions || 0) > 0, go: "activity" as const },
  ]
  const stepsDone = steps.filter((x) => x.done).length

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
        <Link href="/publisher/offerwall" className="inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[14px] font-medium text-oz-muted hover:text-oz-ink">
          <ArrowLeft className="h-4 w-4" /> Offerwalls
        </Link>
        <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="min-w-0 break-words text-[27px] font-semibold leading-[1.08] tracking-[-0.015em] text-oz-ink sm:text-[32px]">{offerwall.name}</h1>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium",
                  offerwall.isActive
                    ? "bg-oz-good/15 text-oz-good"
                    : review?.status === "pending"
                      ? "bg-oz-warn/15 text-oz-warn"
                      : locked
                        ? "bg-oz-bad/15 text-oz-bad"
                        : "bg-oz-ink/[0.06] text-oz-muted",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", offerwall.isActive ? "bg-oz-good" : review?.status === "pending" ? "bg-oz-warn" : locked ? "bg-oz-bad" : "bg-oz-ink/40")} />
                {offerwall.isActive ? "Live" : review?.status === "pending" ? "In review" : review?.status === "rejected" ? "Needs changes" : review?.status === "suspended" ? "Paused by our team" : "Paused"}
              </span>
            </div>
            <p className="mt-2 text-[15.5px] text-oz-muted">
              Users get {perDollar.toLocaleString("en-US")} {unitName} for each $1 you earn ({settings.userPayoutPercent}% of your earnings, at $1 ={" "}
              {settings.pointsPerDollar.toLocaleString("en-US")} {unitName})
            </p>
          </div>
          <Button asChild variant="frost" className="h-10 w-fit rounded-full px-4">
            <a href={`${offerwallBase}/demo_user`} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Open wall
            </a>
          </Button>
        </div>
      </div>

      {locked && review && (
        <div
          className={cn(
            "flex gap-3 rounded-2xl border p-4 sm:p-5",
            review.status === "pending" ? "border-oz-warn/25 bg-oz-warn/[0.07]" : "border-oz-bad/25 bg-oz-bad/[0.07]",
          )}
        >
          {review.status === "pending" ? <Clock className="mt-0.5 h-5 w-5 shrink-0 text-oz-warn" /> : <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-oz-bad" />}
          <div className="min-w-0 text-[14.5px] leading-relaxed text-oz-body">
            <p className="font-semibold text-oz-ink">
              {review.status === "pending" ? "Waiting for approval" : review.status === "rejected" ? "This wall needs changes" : "Paused by our team"}
            </p>
            <p className="mt-0.5">
              {review.status === "pending"
                ? "Our team checks new walls before they go live, usually within a day. You can add the integration meanwhile; we'll email you when it's approved."
                : review.status === "rejected"
                  ? "Make the changes below, then ask Support to review it again."
                  : "Your users see no offers on this wall right now. Contact Support if you have questions."}
            </p>
            {review.note && <p className="mt-2 rounded-xl bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.25))] px-3 py-2 text-oz-body">“{review.note}”</p>}
            {review.status !== "pending" && (
              <Link href="/publisher/support" className="mt-2 inline-flex items-center gap-1 font-medium text-pz-soft hover:text-oz-ink">
                <MessageCircle className="h-3.5 w-3.5" /> Message Support
              </Link>
            )}
          </div>
        </div>
      )}

      {stepsDone < steps.length && (
        <Surface className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardLabel>Launch checklist</CardLabel>
              <p className="mt-1 text-[14px] text-oz-muted">
                {stepsDone} of {steps.length} done. Finish these and your wall starts earning.
              </p>
            </div>
            <span className="num text-[22px] font-semibold tabular-nums text-oz-ink">{Math.round((stepsDone / steps.length) * 100)}%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-oz-ink/[0.07]">
            <div className="pz-grow h-full rounded-full bg-[linear-gradient(90deg,#D9C29A,#7BD8A8)] transition-all" style={{ width: `${(stepsDone / steps.length) * 100}%` }} />
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
            {steps.map((st) => (
              <li key={st.label}>
                <button
                  type="button"
                  onClick={() => setSection(st.go)}
                  className={cn(
                    "flex h-full w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[14px] leading-snug transition-colors sm:text-[14.5px]",
                    st.done ? "border-transparent bg-oz-ink/[0.02] text-oz-faint" : "border-oz-ink/[0.08] bg-oz-ink/[0.03] text-oz-ink hover:border-oz-ink/20",
                  )}
                >
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full", st.done ? "bg-oz-good/20 text-oz-good" : "border border-oz-ink/25")}>
                    {st.done && <Check className="h-3 w-3" />}
                  </span>
                  <span className={cn(st.done && "line-through decoration-oz-ink/25")}>{st.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </Surface>
      )}

      <MetricStrip
        items={[
          { label: "Views", value: (stats?.totalImpressions || 0).toLocaleString("en-US") },
          { label: "Clicks", value: (stats?.totalClicks || 0).toLocaleString("en-US"), note: `${ctr.toFixed(1)}% of views` },
          { label: "Conversions", value: (stats?.totalConversions || 0).toLocaleString("en-US"), tone: "good" },
          { label: `User gets per $1`, value: `${perDollar.toLocaleString("en-US")} ${unitName}`, note: `${settings.userPayoutPercent}% at $1 = ${settings.pointsPerDollar.toLocaleString("en-US")}`, tone: "brand" },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div>
            <div role="tablist" aria-label="Offerwall sections" className="grid w-full grid-cols-4 rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-1 sm:inline-flex sm:w-auto">
              {SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={section === sec.id}
                  onClick={() => setSection(sec.id)}
                  className={cn(
                    "whitespace-nowrap rounded-full px-2 py-1.5 text-[14.5px] font-medium transition-colors sm:px-4",
                    section === sec.id ? "bg-oz-ink text-oz-on-ink" : "text-oz-muted hover:text-oz-ink",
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
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-oz-ink/[0.07] bg-oz-ink/[0.02] p-4">
                <div>
                  <p className="flex items-center gap-1.5 text-[15.5px] font-medium text-oz-ink">
                    {locked && <Lock className="h-3.5 w-3.5 text-oz-muted" />}
                    Wall is {settings.isActive ? "live" : review?.status === "pending" ? "in review" : "paused"}
                  </p>
                  <p className="text-[13.5px] text-oz-faint">{locked ? "Our team turns it on once it's approved." : "Paused walls show your users no offers."}</p>
                </div>
                <Switch checked={settings.isActive} disabled={locked} onCheckedChange={(checked) => setSettings({ ...settings, isActive: checked })} aria-label="Wall live" />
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
                  <Label htmlFor="ow-rate">Exchange rate ({settings.currencyName || "Points"} per $1)</Label>
                  <Input
                    id="ow-rate"
                    type="number"
                    value={settings.pointsPerDollar}
                    onChange={(e) => setSettings({ ...settings, pointsPerDollar: parseInt(e.target.value) || 0 })}
                    min={rules?.minRate ?? 1}
                    max={rules?.maxRate ?? 1000000}
                  />
                  {rules && (rules.minRate > 1 || rules.maxRate < 1000000) && (
                    <p className="text-[13px] text-oz-faint">
                      Allowed: {rules.minRate.toLocaleString("en-US")}–{rules.maxRate.toLocaleString("en-US")}
                    </p>
                  )}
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
                  <Label htmlFor="ow-share">User share of your earnings (%)</Label>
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
              <p className="rounded-2xl bg-oz-ink/[0.03] px-4 py-3 text-[13.5px] leading-relaxed text-oz-muted">
                Example: an offer pays you $10.00.
                {settings.publisherCutPercent > 0
                  ? ` After the ${settings.publisherCutPercent}% wall fee you earn $${exampleEarned.toFixed(2)}.`
                  : " With no wall fee you keep all of it."}{" "}
                Your users get {settings.userPayoutPercent}% of that at $1 = {settings.pointsPerDollar.toLocaleString("en-US")}: {exampleReward.toLocaleString("en-US")}{" "}
                {settings.currencyName || "Points"}. That is {perDollar.toLocaleString("en-US")} {settings.currencyName || "Points"} for each $1 an offer pays you.
              </p>
              <div className="space-y-2">
                <Label>Accent colour</Label>
                <ColorField value={settings.primaryColor} onChange={(v) => setSettings({ ...settings, primaryColor: v })} />
              </div>
              <div className="space-y-2">
                <Label>Theme</Label>
                <ThemeField value={settings.theme} onChange={(v) => setSettings({ ...settings, theme: v })} />
              </div>
              <Button onClick={handleSave} disabled={loading} variant="bright" className="h-12 w-full rounded-full text-[16px] font-semibold">
                {loading ? "Saving…" : "Save changes"}
              </Button>
            </Surface>
          )}

          {section === "embed" && (
            <div className="space-y-4">
              <Surface className="p-5 sm:p-6">
                <CardLabel>Wall link</CardLabel>
                <p className="mt-1.5 text-[14px] text-oz-muted">Open it in a WebView or new tab with each user&apos;s ID at the end.</p>
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-pz/30 bg-pz/[0.07] p-1.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-oz-ink">{offerwallBase}/YOUR_USER_ID</code>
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
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13.5px] font-medium transition-colors disabled:opacity-50",
                      confirmRegen ? "bg-oz-bad/15 text-oz-bad" : "text-oz-muted hover:bg-oz-ink/[0.05] hover:text-oz-ink",
                    )}
                    aria-label={confirmRegen ? "Confirm regenerate API key" : "Regenerate API key"}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {confirmRegen ? "Tap again to confirm" : "Regenerate"}
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-1.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-oz-ink">{offerwall.apiKey}</code>
                  <Button variant="frost" size="icon-sm" className="h-9 w-9 shrink-0 rounded-full" onClick={() => copyToClipboard(offerwall.apiKey, "API key")} aria-label="Copy API key">
                    <Copy />
                  </Button>
                </div>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <CardLabel>Add it to your app</CardLabel>
                <div role="tablist" aria-label="Platform" className="mt-3 grid grid-cols-4 gap-1.5">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={platform === p.id}
                      onClick={() => setPlatform(p.id)}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[13.5px] font-medium transition-colors",
                        platform === p.id ? "border-pz bg-pz/[0.12] text-oz-ink" : "border-oz-ink/[0.08] text-oz-muted hover:text-oz-ink",
                      )}
                    >
                      <p.icon className="h-4 w-4" />
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-[15px] font-medium text-oz-ink">{snippet.title}</p>
                  <button type="button" onClick={() => copyToClipboard(snippet.code, snippet.title)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13.5px] font-medium text-pz-soft hover:bg-oz-ink/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-oz-muted">
                  {snippet.hint} Add <code className="font-mono text-oz-body">?sub1=…</code> (to sub5) and those values come back in your postback.
                </p>
                <pre className="mt-3 max-h-72 overflow-auto rounded-2xl border border-oz-ink/[0.06] bg-oz-canvas p-4 font-mono text-[13px] leading-relaxed text-oz-body">
                  <code>{snippet.code}</code>
                </pre>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <CardLabel>Offers API</CardLabel>
                  <button type="button" onClick={() => copyToClipboard(offersApiExample, "Offers API example")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13.5px] font-medium text-pz-soft hover:bg-oz-ink/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-oz-muted">
                  Build your own offer list. Every offer comes with what you earn and what your user gets, already worked out with this wall&apos;s settings.
                </p>
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-1.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-oz-ink">GET {origin}/api/v1/offers?api_key={offerwall.apiKey}&amp;user_id=YOUR_USER_ID</code>
                  <Button
                    variant="frost"
                    size="icon-sm"
                    className="h-9 w-9 shrink-0 rounded-full"
                    onClick={() => copyToClipboard(`${origin}/api/v1/offers?api_key=${offerwall.apiKey}&user_id=YOUR_USER_ID`, "Offers API URL")}
                    aria-label="Copy Offers API URL"
                  >
                    <Copy />
                  </Button>
                </div>
                <dl className="mt-3 divide-y divide-oz-ink/[0.06] rounded-2xl border border-oz-ink/[0.07] bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.2))] text-[14px]">
                  {[
                    ["payout_usd", "What you earn on the offer, in US dollars."],
                    [
                      "points",
                      `What your user gets: payout_usd × ${settings.userPayoutPercent}% × ${settings.pointsPerDollar.toLocaleString("en-US")}. An offer paying you $1.00 gives ${Math.round(settings.pointsPerDollar * (settings.userPayoutPercent / 100)).toLocaleString("en-US")} ${unitName}. The same number your wall shows and your postback sends.`,
                    ],
                    ["steps", "For offers paid per step: each step's name and points."],
                    ["click_url", "Open it on the user's own device (browser or WebView) when they start the offer. The click is recorded with their device, then they go to the offer."],
                    ["Optional", "&country=US, &device=android | ios | desktop, &category=Gaming. sub1 to sub5 on click_url come back in your postback."],
                  ].map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 px-4 py-2.5">
                      <dt className="font-mono text-[13px] text-oz-body">{k}</dt>
                      <dd className="text-oz-muted">{v}</dd>
                    </div>
                  ))}
                </dl>
                <pre className="mt-3 overflow-auto rounded-2xl border border-oz-ink/[0.06] bg-oz-canvas p-4 font-mono text-[13px] leading-relaxed text-oz-body">
                  <code>{offersApiExample}</code>
                </pre>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <CardLabel>Rewards API</CardLabel>
                  <button type="button" onClick={() => copyToClipboard(apiExample, "API example")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13.5px] font-medium text-pz-soft hover:bg-oz-ink/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1.5 text-[14px] text-oz-muted">Read a user&apos;s reward status from your backend.</p>
                <pre className="mt-3 overflow-auto rounded-2xl border border-oz-ink/[0.06] bg-oz-canvas p-4 font-mono text-[13px] leading-relaxed text-oz-body">
                  <code>{apiExample}</code>
                </pre>
              </Surface>
            </div>
          )}

          {section === "postback" && (
            <Surface className="space-y-5 p-5 sm:p-6">
              <div className="flex gap-3 rounded-2xl border border-oz-warn/25 bg-oz-warn/[0.07] p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-oz-warn" />
                <p className="text-[14px] leading-relaxed text-oz-body">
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
                  className="font-mono text-[15px]"
                />
                <p className="text-[13.5px] text-oz-faint">Must be HTTPS and reachable from the internet.</p>
              </div>
              <div>
                <CardLabel>Macros</CardLabel>
                <dl className="mt-3 overflow-hidden rounded-2xl border border-oz-ink/[0.07]">
                  {REWARD_MACROS.map((m) => ({
                    macro: m.token,
                    desc: m.token === "{currency}" ? `Your currency name: ${settings.currencyName || "Points"}` : m.desc,
                  })).map((item, i) => (
                    <div key={item.macro} className={cn("grid grid-cols-[minmax(0,130px)_minmax(0,1fr)] gap-3 px-4 py-2.5", i > 0 && "border-t border-oz-ink/[0.06]")}>
                      <dt>
                        <button type="button" onClick={() => copyToClipboard(item.macro, item.macro)} className="font-mono text-[13.5px] font-medium text-pz-soft hover:text-oz-ink">
                          {item.macro}
                        </button>
                      </dt>
                      <dd className="text-[14px] text-oz-muted">{item.desc}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="rounded-2xl bg-oz-ink/[0.03] p-4">
                <p className="text-[14px] font-medium text-oz-ink">Example</p>
                <code className="mt-2 block break-all font-mono text-[13px] text-oz-muted">
                  {"https://yoursite.com/api/credit?user_id={user_id}&reward={user_reward}&txn={transaction_id}&status={status}&sig={signature}"}
                </code>
                <p className="mt-3 text-[13.5px] leading-relaxed text-oz-faint">
                  We call it when a conversion is approved (status=confirmed), and again with status=rejected if it is later reversed, so take the reward back then.
                  Answer with any 2xx code, also for a transaction you already handled; anything else is retried.{" "}
                  <span className="text-oz-body">
                    {"{user_reward}"} is a {(settings.currencyName || "Points").toLowerCase()} amount, not dollars
                  </span>: credit it as it is.
                </p>
              </div>
              <PostbackSecretKey />
              <div className="rounded-2xl border border-oz-ink/[0.07] p-4">
                <p className="text-[15px] font-medium text-oz-ink">Test your postback</p>
                <p className="mt-0.5 text-[13.5px] text-oz-faint">Sends a real request to the saved URL with sample values. It doesn&apos;t create a conversion or reward.</p>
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
                  <div className="mt-3 space-y-3 text-[13.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-oz-ink">{testResult.status === "sent" ? "Delivered" : "Request failed"}</span>
                      <StatusChip status={testResult.status === "sent" ? "sent" : "failed"} />
                    </div>
                    <p className="text-oz-muted">{testResult.response}</p>
                    {testResult.url ? <p className="break-all rounded-xl bg-oz-canvas p-2.5 font-mono text-oz-muted">{testResult.url}</p> : null}
                    <div>
                      <p className="mb-1 font-medium text-oz-body">Parameters sent</p>
                      <pre className="max-h-48 overflow-auto rounded-xl bg-oz-canvas p-2.5 font-mono text-oz-muted">{JSON.stringify(testResult.parameters, null, 2)}</pre>
                    </div>
                  </div>
                ) : null}
              </div>
              <Button onClick={handleSave} disabled={loading} variant="bright" className="h-12 w-full rounded-full text-[16px] font-semibold">
                {loading ? "Saving…" : "Save postback"}
              </Button>
            </Surface>
          )}

          {section === "activity" && (
            <Surface className="overflow-hidden">
              <div className="p-5 pb-3 sm:p-6 sm:pb-3">
                <CardLabel>Recent activity</CardLabel>
                <p className="mt-1.5 text-[14px] text-oz-muted">Latest clicks and conversions on this wall.</p>
              </div>
              {stats?.recentActivity && stats.recentActivity.length > 0 ? (
                <ul className="divide-y divide-oz-ink/[0.06] border-t border-oz-ink/[0.06]">
                  {stats.recentActivity.map((activity) => {
                    const converted = activity.status === "converted"
                    return (
                      <li key={activity.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", converted ? "bg-oz-good/15 text-oz-good" : "bg-oz-ink/[0.06] text-oz-muted")}>
                          {converted ? <CheckCircle2 className="h-4 w-4" /> : <MousePointerClick className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-[14px] text-oz-ink">{activity.externalUserId}</p>
                          <p className="text-[13px] text-oz-faint">
                            <LocalTime value={activity.createdAt} mode="short" />
                          </p>
                        </div>
                        <div className="text-right">
                          <StatusChip status={converted ? "approved" : activity.status} />
                          {activity.pointsAwarded ? (
                            <p className="mt-1 text-[13.5px] font-medium text-oz-good">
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
                <span className="text-[13px] text-oz-faint">{section === "look" ? "Updates as you edit" : "Your saved look"}</span>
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
