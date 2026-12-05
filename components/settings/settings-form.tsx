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
import { Percent } from "lucide-react"
import { updatePlatformDefaultCut } from "@/app/actions/admin"

export function SettingsForm({ initialDefaultCut = 0 }: { initialDefaultCut?: number }) {
  const [isSaving, setIsSaving] = useState(false)
  const [payoutCut, setPayoutCut] = useState(String(initialDefaultCut))
  const [isSavingCut, setIsSavingCut] = useState(false)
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
    autoApproveConversions: false,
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
      toast.error("Default cut must be between 0 and 100")
      return
    }
    setIsSavingCut(true)
    try {
      await updatePlatformDefaultCut(value)
      toast.success(`Default cut set to ${value}%. Applied to offers without their own cut.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save default cut")
    } finally {
      setIsSavingCut(false)
    }
  }

  const publisherShare = (() => {
    const v = parseFloat(payoutCut)
    if (Number.isNaN(v)) return null
    return Math.min(100, Math.max(0, 100 - v))
  })()

  return (
    <div className="space-y-6">
      {/* Payout Cut (Commission) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-brand-600" />
            Default Publisher Payout Cut
          </CardTitle>
          <CardDescription>
            Set the default percentage your platform keeps. This applies to offers that don&apos;t
            have their own cut set on the offer page. It affects both the payout publishers see and
            the amount they actually earn on each conversion for those offers.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payoutCut">Default Platform Cut (%)</Label>
              <div className="relative max-w-[200px]">
                <Input
                  id="payoutCut"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={payoutCut}
                  onChange={(e) => setPayoutCut(e.target.value)}
                  className="pr-8 text-base"
                />
                <Percent className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">
                e.g. 30 means you keep 30% and publishers receive 70%.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Publisher Receives</Label>
              <div className="flex h-10 items-center rounded-md border border-input bg-[#F8F6FF] px-3 text-base font-semibold text-brand-700">
                {publisherShare === null ? "—" : `${publisherShare}%`}
                <span className="ml-2 text-xs font-normal text-muted-foreground">of each payout</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Example: a $10.00 offer pays publishers $
                {publisherShare === null ? "0.00" : (10 * (publisherShare / 100)).toFixed(2)}.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleSaveCut} disabled={isSavingCut}>
              {isSavingCut ? "Saving..." : "Save Default Cut"}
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
          
          <Separator />
          
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Auto-Approve Conversions</Label>
              <p className="text-sm text-muted-foreground">
                Automatically approve conversions after the hold period
              </p>
            </div>
            <Switch
              checked={settings.autoApproveConversions}
              onCheckedChange={(checked) => setSettings({ ...settings, autoApproveConversions: checked })}
            />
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
