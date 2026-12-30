"use client"

import { canTakeBack, REWARD_MACROS } from "@/lib/postback/macros"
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
                  offerwall.isActive
                    ? "bg-[#10B981]/15 text-[#3DDC97]"
                    : review?.status === "pending"
                      ? "bg-[#F59E0B]/15 text-[#F6C454]"
                      : locked
                        ? "bg-[#EF4444]/15 text-[#FF8080]"
                        : "bg-white/[0.06] text-white/55",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", offerwall.isActive ? "bg-[#3DDC97]" : review?.status === "pending" ? "bg-[#F6C454]" : locked ? "bg-[#FF8080]" : "bg-white/40")} />
                {offerwall.isActive ? "Live" : review?.status === "pending" ? "In review" : review?.status === "rejected" ? "Needs changes" : review?.status === "suspended" ? "Paused by our team" : "Paused"}
              </span>
            </div>
            <p className="mt-2 text-[14.5px] text-white/55">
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
            review.status === "pending" ? "border-[#F6C454]/25 bg-[#F59E0B]/[0.07]" : "border-[#FF8080]/25 bg-[#EF4444]/[0.07]",
          )}
        >
          {review.status === "pending" ? <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#F6C454]" /> : <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#FF8080]" />}
          <div className="min-w-0 text-[13.5px] leading-relaxed text-white/75">
            <p className="font-semibold text-white">
              {review.status === "pending" ? "Waiting for approval" : review.status === "rejected" ? "This wall needs changes" : "Paused by our team"}
            </p>
            <p className="mt-0.5">
              {review.status === "pending"
                ? "Our team checks new walls before they go live, usually within a day. You can add the integration meanwhile; we'll email you when it's approved."
                : review.status === "rejected"
                  ? "Make the changes below, then ask Support to review it again."
                  : "Your users see no offers on this wall right now. Contact Support if you have questions."}
            </p>
            {review.note && <p className="mt-2 rounded-xl bg-black/25 px-3 py-2 text-white/80">“{review.note}”</p>}
            {review.status !== "pending" && (
              <Link href="/publisher/support" className="mt-2 inline-flex items-center gap-1 font-medium text-[#C2B6FF] hover:text-white">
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
              <p className="mt-1 text-[13px] text-white/50">
                {stepsDone} of {steps.length} done. Finish these and your wall starts earning.
              </p>
            </div>
            <span className="font-display text-[22px] font-semibold tabular-nums text-white">{Math.round((stepsDone / steps.length) * 100)}%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div className="h-full rounded-full bg-[#8B6CFF] transition-all" style={{ width: `${(stepsDone / steps.length) * 100}%` }} />
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
            {steps.map((st) => (
              <li key={st.label}>
                <button
                  type="button"
                  onClick={() => setSection(st.go)}
                  className={cn(
                    "flex h-full w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[13px] leading-snug transition-colors sm:text-[13.5px]",
                    st.done ? "border-transparent bg-white/[0.02] text-white/45" : "border-white/[0.08] bg-white/[0.03] text-white hover:border-white/20",
                  )}
                >
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full", st.done ? "bg-[#10B981]/20 text-[#3DDC97]" : "border border-white/25")}>
                    {st.done && <Check className="h-3 w-3" />}
                  </span>
                  <span className={cn(st.done && "line-through decoration-white/25")}>{st.label}</span>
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
            <div role="tablist" aria-label="Offerwall sections" className="oz-switch">
              {SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={section === sec.id}
                  onClick={() => setSection(sec.id)}
                  className="whitespace-nowrap"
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
                  <p className="flex items-center gap-1.5 text-[14.5px] font-medium text-white">
                    {locked && <Lock className="h-3.5 w-3.5 text-white/50" />}
                    Wall is {settings.isActive ? "live" : review?.status === "pending" ? "in review" : "paused"}
                  </p>
                  <p className="text-[12.5px] text-white/45">{locked ? "Our team turns it on once it's approved." : "Paused walls show your users no offers."}</p>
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
                    <p className="text-[12px] text-white/40">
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
              <p className="rounded-2xl bg-white/[0.03] px-4 py-3 text-[12.5px] leading-relaxed text-white/50">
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
                        "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[12.5px] font-medium transition-colors",
                        platform === p.id ? "border-[#8C70FF] bg-[#8C70FF]/[0.12] text-white" : "border-white/[0.08] text-white/55 hover:text-white",
                      )}
                    >
                      <p.icon className="h-4 w-4" />
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-[14px] font-medium text-white">{snippet.title}</p>
                  <button type="button" onClick={() => copyToClipboard(snippet.code, snippet.title)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-white/50">
                  {snippet.hint} Add <code className="font-mono text-white/75">?sub1=…</code> (to sub5) and those values come back in your postback.
                </p>
                <pre className="mt-3 max-h-72 overflow-auto rounded-2xl border border-white/[0.06] bg-[#05060A] p-4 font-mono text-[12px] leading-relaxed text-white/75">
                  <code>{snippet.code}</code>
                </pre>
              </Surface>

              <Surface className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <CardLabel>Offers API</CardLabel>
                  <button type="button" onClick={() => copyToClipboard(offersApiExample, "Offers API example")} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium text-[#C2B6FF] hover:bg-white/[0.05]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/50">
                  Build your own offer list. Every offer comes with what you earn and what your user gets, already worked out with this wall&apos;s settings.
                </p>
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1.5 pl-4">
                  <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-white/85">GET {origin}/api/v1/offers?api_key={offerwall.apiKey}&amp;user_id=YOUR_USER_ID</code>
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
                <dl className="mt-3 divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-black/20 text-[13px]">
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
                      <dt className="font-mono text-[12px] text-white/80">{k}</dt>
                      <dd className="text-white/55">{v}</dd>
                    </div>
                  ))}
                </dl>
                <pre className="mt-3 overflow-auto rounded-2xl border border-white/[0.06] bg-[#05060A] p-4 font-mono text-[12px] leading-relaxed text-white/75">
                  <code>{offersApiExample}</code>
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
                {settings.postbackUrl.trim() && !canTakeBack(settings.postbackUrl) ? (
                  <p className="text-[13px] leading-relaxed text-[#F6C454]">
                    Add <code className="font-mono">{"{status}"}</code>{" "}
                    to it. Without it your server can&apos;t tell a new reward from one to take back, so we only send the new ones.
                  </p>
                ) : null}
              </div>
              <div>
                <CardLabel>Macros</CardLabel>
                <dl className="mt-3 overflow-hidden rounded-2xl border border-white/[0.07]">
                  {REWARD_MACROS.map((m) => ({
                    macro: m.token,
                    desc: m.token === "{currency}" ? `Your currency name: ${settings.currencyName || "Points"}` : m.desc,
                  })).map((item, i) => (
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
                  {"https://yoursite.com/api/credit?user_id={user_id}&reward={user_reward}&txn={transaction_id}&status={status}&sig={signature}"}
                </code>
                <p className="mt-3 text-[12.5px] leading-relaxed text-white/45">
                  We call it when a conversion is approved (status=confirmed), and again with status=rejected if it is later reversed, so take the reward back then.
                  Answer with any 2xx code, also for a transaction you already handled; anything else is retried.{" "}
                  <span className="text-white/70">
                    {"{user_reward}"} is a {(settings.currencyName || "Points").toLowerCase()} amount, not dollars
                  </span>: credit it as it is.
                </p>
              </div>
              <PostbackSecretKey />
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
