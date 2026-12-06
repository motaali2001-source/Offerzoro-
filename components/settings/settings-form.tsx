"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Percent, Zap } from "lucide-react"
import { updateConversionApproval, updatePlatformDefaultCut } from "@/app/actions/admin"

export function SettingsForm({
  initialDefaultCut = 0,
  initialApprovalMode = "auto",
}: {
  initialDefaultCut?: number
  initialApprovalMode?: "auto" | "manual"
}) {
  const [isSaving, setIsSaving] = useState(false)
  const [payoutCut, setPayoutCut] = useState(String(initialDefaultCut))
  const [isSavingCut, setIsSavingCut] = useState(false)
  const [approvalMode, setApprovalMode] = useState<"auto" | "manual">(initialApprovalMode)
  const [savedApprovalMode, setSavedApprovalMode] = useState<"auto" | "manual">(initialApprovalMode)
  const [isSavingApproval, setIsSavingApproval] = useState(false)
  const [settings, setSettings] = useState({
    // General
    platformName: "OfferZoro",
    supportEmail: "support@offerzoro.com",
    timezone: "UTC",
    currency: "USD",
    
    // Tracking
    cookieDuration: "30",
    trackingDomain: "",
    
    // Payouts
    minimumPayout: "50",
    payoutFrequency: "monthly",
    holdPeriod: "7",
    
    // Notifications
    emailNotifications: true,
    newAffiliateAlert: true,
    conversionAlert: true,
    payoutAlert: true,
  })

  const handleSave = async () => {
    setIsSaving(true)
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000))
    toast.success("Settings saved successfully")
    setIsSaving(false)
  }

  const handleSaveCut = async () => {
    const value = parseFloat(payoutCut)
    if (Number.isNaN(value) || value < 0 || value > 100) {
      toast.error("Margin must be between 0 and 100")
      return
    }
    setIsSavingCut(true)
    try {
      await updatePlatformDefaultCut(value)
      toast.success(`Margin set to ${value}%. Publishers now see and earn ${Math.max(0, 100 - value)}% of each payout.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save margin")
    } finally {
      setIsSavingCut(false)
    }
  }

  const handleSaveApproval = async () => {
    setIsSavingApproval(true)
    try {
      await updateConversionApproval(approvalMode)
      setSavedApprovalMode(approvalMode)
      toast.success(approvalMode === "auto" ? "Conversions are approved and postbacks fire instantly" : "Conversions now wait for your review")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save")
    } finally {
      setIsSavingApproval(false)
    }
  }

  const publisherShare = (() => {
    const v = parseFloat(payoutCut)
    if (Number.isNaN(v)) return null
    return Math.min(100, Math.max(0, 100 - v))
  })()

  return (
    <div className="space-y-6">
      {/* Margin */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-brand-600" />
            Your margin
          </CardTitle>
          <CardDescription>
            The share of each AdBreak payout you keep. Publishers only ever see and earn the rest: on the offers list,
            in their balance and in their postback. An offer with its own margin (offer page) uses that instead.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payoutCut">Margin (%)</Label>
              <div className="relative max-w-[200px]">
                <Input
                  id="payoutCut"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={payoutCut}
                  onChange={(e) => setPayoutCut(e.target.value)}
                  className="pr-8 text-base"
                />
                <Percent className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">e.g. 10 means you keep 10% and publishers get 90%.</p>
            </div>
            <div className="space-y-2">
              <Label>Example</Label>
              <div className="space-y-1.5 rounded-md border border-input bg-[#F7F8FA] px-3 py-2.5 text-[13.5px]">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">AdBreak pays you</span>
                  <span className="font-semibold tabular-nums">$20.00</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Publisher sees and gets</span>
                  <span className="font-semibold tabular-nums text-brand-700">
                    {publisherShare === null ? "—" : `$${(20 * (publisherShare / 100)).toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between gap-3 border-t border-input pt-1.5">
                  <span className="text-muted-foreground">You keep</span>
                  <span className="font-semibold tabular-nums text-emerald-700">
                    {publisherShare === null ? "—" : `$${(20 - 20 * (publisherShare / 100)).toFixed(2)}`}
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                If AdBreak pays less than listed, the publisher&apos;s payout drops with it, so you never pay out more than you received.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleSaveCut} disabled={isSavingCut}>
              {isSavingCut ? "Saving..." : "Save margin"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Approval and postbacks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-brand-600" />
            When AdBreak confirms a conversion
          </CardTitle>
          <CardDescription>
            Applies to tracking links and offerwalls. Reversals from AdBreak always undo the conversion (or open a chargeback if it was approved).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {([
              {
                value: "auto",
                title: "Approve and notify instantly",
                text: "The publisher is credited and their postback fires the same second. Failed postbacks are retried automatically.",
              },
              {
                value: "manual",
                title: "Hold for my review",
                text: "Conversions wait as pending. The publisher's postback fires when you approve one on the Conversions page.",
              },
            ] as const).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setApprovalMode(option.value)}
                aria-pressed={approvalMode === option.value}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  approvalMode === option.value ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-input hover:bg-[#F7F8FA]"
                }`}
              >
                <span className="flex items-center gap-2 text-[14px] font-semibold">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      approvalMode === option.value ? "border-brand-600" : "border-[#0F1222]/25"
                    }`}
                  >
                    {approvalMode === option.value && <span className="h-2 w-2 rounded-full bg-brand-600" />}
                  </span>
                  {option.title}
                  {option.value === "auto" && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Recommended</span>}
                </span>
                <span className="mt-1.5 block text-[13px] leading-relaxed text-muted-foreground">{option.text}</span>
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={handleSaveApproval} disabled={isSavingApproval || approvalMode === savedApprovalMode}>
              {isSavingApproval ? "Saving..." : "Save"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* General Settings */}
      <Card>
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
          <CardDescription>Basic configuration for your platform</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="platformName">Platform Name</Label>
              <Input
                id="platformName"
                value={settings.platformName}
                onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="supportEmail">Support Email</Label>
              <Input
                id="supportEmail"
                type="email"
                value={settings.supportEmail}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Select
                value={settings.timezone}
                onValueChange={(value) => setSettings({ ...settings, timezone: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC">UTC</SelectItem>
                  <SelectItem value="America/New_York">Eastern Time</SelectItem>
                  <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                  <SelectItem value="Europe/London">London</SelectItem>
                  <SelectItem value="Europe/Paris">Paris</SelectItem>
                  <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Default Currency</Label>
              <Select
                value={settings.currency}
                onValueChange={(value) => setSettings({ ...settings, currency: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="GBP">GBP (£)</SelectItem>
                  <SelectItem value="CAD">CAD ($)</SelectItem>
                  <SelectItem value="AUD">AUD ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tracking Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Tracking Settings</CardTitle>
          <CardDescription>Configure click and conversion tracking</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cookieDuration">Cookie Duration (days)</Label>
              <Input
                id="cookieDuration"
                type="number"
                min="1"
                max="365"
                value={settings.cookieDuration}
                onChange={(e) => setSettings({ ...settings, cookieDuration: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trackingDomain">Custom Tracking Domain</Label>
              <Input
                id="trackingDomain"
                value={settings.trackingDomain}
                onChange={(e) => setSettings({ ...settings, trackingDomain: e.target.value })}
                placeholder="track.yourdomain.com"
              />
            </div>
          </div>

          <Separator />

          <p className="text-sm text-muted-foreground">
            Conversion postbacks are handled by the <strong>Global Postback URL</strong> above.
            Each publisher configures where their approved conversions are forwarded from their
            own profile, or you can set it on the affiliate&apos;s detail page.
          </p>
        </CardContent>
      </Card>

      {/* Payout Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Payout Settings</CardTitle>
          <CardDescription>Control the payout experience shown in the branded OfferZoro Payment Center</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="minimumPayout">Minimum Payout ($)</Label>
              <Input
                id="minimumPayout"
                type="number"
                min="0"
                value={settings.minimumPayout}
                onChange={(e) => setSettings({ ...settings, minimumPayout: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payoutFrequency">Payout Frequency</Label>
              <Select
                value={settings.payoutFrequency}
                onValueChange={(value) => setSettings({ ...settings, payoutFrequency: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="biweekly">Bi-Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="net30">Net 30</SelectItem>
                  <SelectItem value="net60">Net 60</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="holdPeriod">Hold Period (days)</Label>
            <Input
              id="holdPeriod"
              type="number"
              min="0"
              max="90"
              value={settings.holdPeriod}
              onChange={(e) => setSettings({ ...settings, holdPeriod: e.target.value })}
              className="max-w-[200px]"
            />
            <p className="text-xs text-muted-foreground">
              Number of days to hold conversions before they become payable
            </p>
          </div>
          
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Settings</CardTitle>
          <CardDescription>Manage email notifications</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Email Notifications</Label>
              <p className="text-sm text-muted-foreground">
                Enable email notifications for important events
              </p>
            </div>
            <Switch
              checked={settings.emailNotifications}
              onCheckedChange={(checked) => setSettings({ ...settings, emailNotifications: checked })}
            />
          </div>
          
          {settings.emailNotifications && (
            <>
              <Separator />
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>New Affiliate Registration</Label>
                  <Switch
                    checked={settings.newAffiliateAlert}
                    onCheckedChange={(checked) => setSettings({ ...settings, newAffiliateAlert: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>New Conversion</Label>
                  <Switch
                    checked={settings.conversionAlert}
                    onCheckedChange={(checked) => setSettings({ ...settings, conversionAlert: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Payout Requested</Label>
                  <Switch
                    checked={settings.payoutAlert}
                    onCheckedChange={(checked) => setSettings({ ...settings, payoutAlert: checked })}
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving} size="lg">
          {isSaving ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  )
}
