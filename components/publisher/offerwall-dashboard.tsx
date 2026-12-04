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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { HeroStat, HeroStats, PageHero } from "@/components/shared/ui-kit"
import {
  Copy,
  RefreshCw,
  Eye,
  Code,
  BarChart3,
  MousePointerClick,
  CheckCircle2,
  Coins,
  ExternalLink,
  Key,
  ArrowLeft,
  Webhook,
  AlertCircle,
} from "lucide-react"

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

  return (
    <div className="space-y-5">
      <PageHero
        kicker={
          <Link href="/publisher/offerwall" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/55 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> All offerwalls
          </Link>
        }
        title={offerwall.name}
        description={`Your users earn ${settings.currencyName || "Points"} at ${settings.pointsPerDollar.toLocaleString("en-US")} per $1. Embed it, tune it, and watch it perform.`}
        actions={
          <>
            <span
              className={
                offerwall.isActive
                  ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[13px] font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/25"
                  : "inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white/60 ring-1 ring-inset ring-white/15"
              }
            >
              <span className={offerwall.isActive ? "h-2 w-2 rounded-full bg-emerald-400" : "h-2 w-2 rounded-full bg-white/40"} />
              {offerwall.isActive ? "Live" : "Paused"}
            </span>
            <Button asChild variant="glass">
              <a href={`/offerwall/${offerwall.apiKey}`} target="_blank" rel="noopener noreferrer">
                Preview wall
              </a>
            </Button>
          </>
        }
      >
        <HeroStats>
          <HeroStat label="Views" value={(stats?.totalImpressions || 0).toLocaleString("en-US")} />
          <HeroStat label="Clicks" value={(stats?.totalClicks || 0).toLocaleString("en-US")} />
          <HeroStat label="Conversions" value={(stats?.totalConversions || 0).toLocaleString("en-US")} tone="good" />
          <HeroStat label={`${settings.currencyName || "Points"} per $1`} value={settings.pointsPerDollar.toLocaleString("en-US")} />
        </HeroStats>
      </PageHero>

      <Tabs defaultValue="integration" className="space-y-5">
        <TabsList>
          <TabsTrigger value="integration">Integration</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="postback">Postback</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="integration" className="space-y-6">
          {/* API Key */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                API Key
              </CardTitle>
              <CardDescription>Use this key to authenticate your offerwall requests</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={offerwall.apiKey}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(offerwall.apiKey, "API key")}
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleRegenerateKey}
                  disabled={loading}
                  aria-label={confirmRegen ? "Confirm regenerate API key" : "Regenerate API key"}
                  className={confirmRegen ? "w-auto px-3 text-rose-600 ring-rose-300" : undefined}
                >
                  <RefreshCw className="h-4 w-4" />
                  {confirmRegen && <span className="text-[12.5px]">Confirm</span>}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={offerwall.isActive ? "success" : "secondary"}>
                  {offerwall.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Embed Code */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="h-5 w-5" />
                Embed Code
              </CardTitle>
              <CardDescription>
                Add this code to your website. Replace YOUR_USER_ID with your user&apos;s unique ID. Optionally
                append <code className="rounded bg-muted px-1">?sub1=YOUR_TRACKING_ID</code> (and sub2&ndash;sub5)
                to the URL &mdash; those values flow through to your postback.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-xs">
                  <code>{integrationCode}</code>
                </pre>
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute right-2 top-2"
                  onClick={() => copyToClipboard(integrationCode, "Embed code")}
                >
                  <Copy className="mr-2 h-3 w-3" />
                  Copy
                </Button>
              </div>
              <Button variant="outline" asChild>
                <a href={`${offerwallBase}/demo_user`} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Preview Offerwall
                </a>
              </Button>
            </CardContent>
          </Card>

          {/* API Example */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Rewards API
              </CardTitle>
              <CardDescription>
                Fetch user reward status from your backend
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-xs">
                  <code>{apiExample}</code>
                </pre>
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute right-2 top-2"
                  onClick={() => copyToClipboard(apiExample, "API example")}
                >
                  <Copy className="mr-2 h-3 w-3" />
                  Copy
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Offerwall Settings</CardTitle>
              <CardDescription>Customize your offerwall appearance and behavior</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Offerwall Active</Label>
                  <p className="text-sm text-muted-foreground">Enable or disable your offerwall</p>
                </div>
                <Switch
                  checked={settings.isActive}
                  onCheckedChange={(checked) => setSettings({ ...settings, isActive: checked })}
                />
              </div>

              <div className="space-y-2">
                <Label>Offerwall Name</Label>
                <Input
                  value={settings.name}
                  onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label>Reward Unit Name</Label>
                <Input
                  value={settings.currencyName}
                  onChange={(e) => setSettings({ ...settings, currencyName: e.target.value })}
                  placeholder="Points"
                  maxLength={20}
                />
                <p className="text-xs text-muted-foreground">
                  The name users see for your reward currency (e.g. Points, Coins, Gems, Credits).
                </p>
              </div>

              <div className="space-y-2">
                <Label>{settings.currencyName || "Points"} per Dollar</Label>
                <Input
                  type="number"
                  value={settings.pointsPerDollar}
                  onChange={(e) => setSettings({ ...settings, pointsPerDollar: parseInt(e.target.value) || 100 })}
                  min={1}
                  max={1000000}
                />
                <p className="text-xs text-muted-foreground">
                  Conversion rate: $1.00 = {settings.pointsPerDollar.toLocaleString("en-US")} {settings.currencyName || "Points"}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Your Cut (%)</Label>
                <Input
                  type="number"
                  value={settings.publisherCutPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      publisherCutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                    })
                  }
                  min={0}
                  max={100}
                  step={1}
                />
                <p className="text-xs text-muted-foreground">
                  Percentage you keep from each offer. The remainder is converted to points for your users.
                </p>
              </div>

              <div className="space-y-2">
                <Label>User Reward Percentage (%)</Label>
                <Input
                  type="number"
                  value={settings.userPayoutPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      userPayoutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 80)),
                    })
                  }
                  min={0}
                  max={100}
                  step={1}
                />
                <p className="text-xs text-muted-foreground">
                  Percentage of your earnings that users receive as rewards. Example: If an offer pays $30 and your cut is 23%, you earn $23.10. Users get {settings.userPayoutPercent}% of that = ${(23.10 * settings.userPayoutPercent / 100).toFixed(2)}.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Primary Color</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={settings.primaryColor}
                    onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                    className="h-10 w-20 cursor-pointer p-1"
                  />
                  <Input
                    value={settings.primaryColor}
                    onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Theme</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={settings.theme === "dark" ? "default" : "outline"}
                    onClick={() => setSettings({ ...settings, theme: "dark" })}
                    className="flex-1"
                  >
                    Dark
                  </Button>
                  <Button
                    type="button"
                    variant={settings.theme === "light" ? "default" : "outline"}
                    onClick={() => setSettings({ ...settings, theme: "light" })}
                    className="flex-1"
                  >
                    Light
                  </Button>
                </div>
              </div>

              <Button onClick={handleSave} disabled={loading} className="w-full">
                {loading ? "Saving..." : "Save Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="postback" className="space-y-6">
          {/* Postback URL Configuration */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-5 w-5" />
                Postback Webhook
              </CardTitle>
              <CardDescription>
                Receive real-time notifications when users complete offers and earn rewards
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 ">
                <div className="flex gap-3">
                  <AlertCircle className="h-5 w-5 flex-shrink-0 text-amber-600 " />
                  <div className="text-sm text-amber-800 ">
                    <p className="font-medium">How it works:</p>
                    <p className="mt-1">When a user completes an offer, we send a webhook to your URL with the reward amount. You can then credit the user in your system.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Postback URL</Label>
                <Input
                  value={settings.postbackUrl}
                  onChange={(e) => setSettings({ ...settings, postbackUrl: e.target.value })}
                  placeholder="https://yoursite.com/api/offerwall/postback"
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  The URL where we send conversion webhooks. Must be HTTPS and publicly accessible.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium mb-3">Available Macros</h4>
                  <div className="space-y-2">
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
                    ].map((item) => (
                      <div key={item.macro} className="flex gap-3 rounded-lg border p-3 bg-[#F7F6FC]">
                        <code className="font-mono font-medium text-sm text-brand-600 flex-shrink-0">
                          {item.macro}
                        </code>
                        <span className="text-sm text-muted-foreground">{item.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border p-4 bg-[#F7F6FC]">
                  <p className="text-sm font-medium mb-3">Example Postback URL:</p>
                  <code className="text-xs break-all text-muted-foreground">
                    https://yoursite.com/api/credit?user_id=&lbrace;user_id&rbrace;&reward=&lbrace;user_reward&rbrace;&currency=&lbrace;currency&rbrace;&txn=&lbrace;transaction_id&rbrace;&status=&lbrace;status&rbrace;
                  </code>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Point this at an endpoint on <span className="font-medium">your</span> server. When a user
                    completes an offer we call it once with the macros filled in, so you can credit that user.
                    <span className="font-medium"> &lbrace;user_reward&rbrace; is a {(settings.currencyName || "Points").toLowerCase()} amount, not dollars</span> — credit it directly.
                  </p>
                </div>
              </div>

              <div className="rounded-lg border bg-[#F7F6FC] p-4 space-y-3">
                <div>
                  <h4 className="text-sm font-medium">Test your webhook</h4>
                  <p className="text-xs text-muted-foreground">
                    Sends a real request to the saved URL with sample conversion values. It does not create a conversion or reward.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestPostback}
                  disabled={testingPostback || !settings.postbackUrl.trim()}
                  className="w-full"
                >
                  {testingPostback ? "Sending test..." : "Send Test Postback"}
                </Button>
                {testResult ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{testResult.status === "sent" ? "Delivered" : "Request failed"}</span>
                      <Badge variant={testResult.status === "sent" ? "success" : "destructive"}>{testResult.response}</Badge>
                    </div>
                    {testResult.url ? (
                      <p className="break-all rounded bg-muted p-2 font-mono text-muted-foreground">{testResult.url}</p>
                    ) : null}
                    <div>
                      <p className="mb-1 font-medium">Parameters sent</p>
                      <pre className="max-h-48 overflow-auto rounded bg-muted p-2 font-mono">{JSON.stringify(testResult.parameters, null, 2)}</pre>
                    </div>
                  </div>
                ) : null}
              </div>

              <Button onClick={handleSave} disabled={loading} className="w-full">
                {loading ? "Saving..." : "Save Postback Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest clicks and conversions on your offerwall</CardDescription>
            </CardHeader>
            <CardContent>
              {stats?.recentActivity && stats.recentActivity.length > 0 ? (
                <div className="space-y-3">
                  {stats.recentActivity.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex items-center justify-between rounded-lg border border-border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`rounded-full p-2 ${
                          activity.status === 'converted' 
                            ? 'bg-green-500/10' 
                            : 'bg-amber-500/10'
                        }`}>
                          {activity.status === 'converted' ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : (
                            <MousePointerClick className="h-4 w-4 text-amber-500" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium">User: {activity.externalUserId}</p>
                          <p className="text-xs text-muted-foreground">
                            <LocalTime value={activity.createdAt} mode="short" />
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant={activity.status === 'converted' ? 'success' : 'secondary'}>
                          {activity.status}
                        </Badge>
                        {activity.pointsAwarded ? (
                          <p className="mt-1 text-sm font-medium text-green-500">
                            +{activity.pointsAwarded} {settings.currencyName.toLowerCase()}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-muted-foreground">
                  No activity yet. Share your offerwall to start tracking.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
