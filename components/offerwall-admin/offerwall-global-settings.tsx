"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Percent, Coins, ShieldCheck } from "lucide-react"
import { updatePlatformDefaultCut } from "@/app/actions/admin"
import { updateOfferwallGlobalSettings } from "@/app/actions/admin-offerwall"
import type { OfferwallApprovalMode } from "@/lib/settings"

export function OfferwallGlobalSettings({
  initialPayoutCut = 0,
  initialDefaultPoints = 100,
  initialApprovalMode = "auto",
}: {
  initialPayoutCut?: number
  initialDefaultPoints?: number
  initialApprovalMode?: OfferwallApprovalMode
}) {
  const [payoutCut, setPayoutCut] = useState(String(initialPayoutCut))
  const [defaultPoints, setDefaultPoints] = useState(String(initialDefaultPoints))
  const [approvalMode, setApprovalMode] = useState<OfferwallApprovalMode>(initialApprovalMode)
  const [isSaving, setIsSaving] = useState(false)

  const publisherShare = (() => {
    const v = parseFloat(payoutCut)
    if (Number.isNaN(v)) return null
    return Math.min(100, Math.max(0, 100 - v))
  })()

  async function handleSave() {
    const cut = parseFloat(payoutCut)
    if (Number.isNaN(cut) || cut < 0 || cut > 100) {
      toast.error("Default cut must be between 0 and 100")
      return
    }
    const points = parseInt(defaultPoints, 10)
    if (Number.isNaN(points) || points < 1) {
      toast.error("Default points per dollar must be at least 1")
      return
    }

    setIsSaving(true)
    try {
      await Promise.all([
        updatePlatformDefaultCut(cut),
        updateOfferwallGlobalSettings({ defaultPointsPerDollar: points, approvalMode }),
      ])
      toast.success("Global offerwall settings saved")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-brand-600" />
          Global Offerwall Settings
        </CardTitle>
        <CardDescription>
          Platform-wide defaults that apply across all offerwalls and their conversions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-6 md:grid-cols-3">
          {/* Platform cut */}
          <div className="space-y-2">
            <Label htmlFor="payoutCut" className="flex items-center gap-1.5">
              <Percent className="h-4 w-4 text-muted-foreground" />
              Default Platform Cut (%)
            </Label>
            <Input
              id="payoutCut"
              type="number"
              min="0"
              max="100"
              step="1"
              value={payoutCut}
              onChange={(e) => setPayoutCut(e.target.value)}
              className="text-base"
            />
            <p className="text-xs text-muted-foreground">
              Publisher receives{" "}
              <span className="font-semibold text-foreground">
                {publisherShare === null ? "—" : `${publisherShare}%`}
              </span>{" "}
              of each conversion.
            </p>
          </div>

          {/* Default points per dollar */}
          <div className="space-y-2">
            <Label htmlFor="defaultPoints" className="flex items-center gap-1.5">
              <Coins className="h-4 w-4 text-muted-foreground" />
              Default Points / $1
            </Label>
            <Input
              id="defaultPoints"
              type="number"
              min="1"
              step="1"
              value={defaultPoints}
              onChange={(e) => setDefaultPoints(e.target.value)}
              className="text-base"
            />
            <p className="text-xs text-muted-foreground">
              Reward rate applied to newly created offerwalls.
            </p>
          </div>

          {/* Approval mode */}
          <div className="space-y-2">
            <Label htmlFor="approvalMode" className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              Conversion Approval
            </Label>
            <Select
              value={approvalMode}
              onValueChange={(v) => setApprovalMode(v as OfferwallApprovalMode)}
            >
              <SelectTrigger id="approvalMode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Instant: approve and notify</SelectItem>
                <SelectItem value="manual">Hold for my review</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {approvalMode === "auto"
                ? "Every network conversion (offerwalls and tracking links) is approved instantly and the publisher's postback fires right away. Same setting as on the Settings page."
                : "Every network conversion waits as pending; the publisher's postback fires when you approve it. Same setting as on the Settings page."}
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Global Settings"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
