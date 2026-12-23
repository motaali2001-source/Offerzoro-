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
import { Percent, Zap } from "lucide-react"
import { updateConversionApproval, updatePlatformDefaultCut } from "@/app/actions/admin"

export function SettingsForm({
  initialDefaultCut = 0,
  initialApprovalMode = "auto",
}: {
  initialDefaultCut?: number
  initialApprovalMode?: "auto" | "manual"
}) {
  const [payoutCut, setPayoutCut] = useState(String(initialDefaultCut))
  const [isSavingCut, setIsSavingCut] = useState(false)
  const [approvalMode, setApprovalMode] = useState<"auto" | "manual">(initialApprovalMode)
  const [savedApprovalMode, setSavedApprovalMode] = useState<"auto" | "manual">(initialApprovalMode)
  const [isSavingApproval, setIsSavingApproval] = useState(false)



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
            <Percent className="h-5 w-5 text-[#B9A9FF]" />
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
              <div className="space-y-1.5 rounded-md border border-input bg-white/[0.03] px-3 py-2.5 text-[13.5px]">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">AdBreak pays you</span>
                  <span className="font-semibold tabular-nums">$20.00</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Publisher sees and gets</span>
                  <span className="font-semibold tabular-nums text-[#B9A9FF]">
                    {publisherShare === null ? "—" : `$${(20 * (publisherShare / 100)).toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between gap-3 border-t border-input pt-1.5">
                  <span className="text-muted-foreground">You keep</span>
                  <span className="font-semibold tabular-nums text-[#4BE3B0]">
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
            <Zap className="h-5 w-5 text-[#B9A9FF]" />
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
                  approvalMode === option.value ? "border-[#8B6CFF] bg-[#8B6CFF]/[0.12] ring-1 ring-[#8B6CFF]" : "border-input hover:bg-white/[0.03]"
                }`}
              >
                <span className="flex items-center gap-2 text-[14px] font-semibold">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      approvalMode === option.value ? "border-[#8B6CFF]" : "border-white/25"
                    }`}
                  >
                    {approvalMode === option.value && <span className="h-2 w-2 rounded-full bg-[#8B6CFF]" />}
                  </span>
                  {option.title}
                  {option.value === "auto" && <span className="rounded-full bg-[#4BE3B0]/[0.12] px-2 py-0.5 text-[11px] font-semibold text-[#4BE3B0]">Recommended</span>}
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

    </div>
  )
}
