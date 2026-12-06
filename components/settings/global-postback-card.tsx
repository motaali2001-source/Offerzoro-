"use client"

import { useState } from "react"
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
import { Webhook, Copy, RotateCcw, Check } from "lucide-react"
import { toast } from "sonner"
import { rotateGlobalPostbackToken } from "@/app/actions/admin"

export function GlobalPostbackCard({ initialUrl }: { initialUrl: string }) {
  const [url, setUrl] = useState(initialUrl)
  const [copied, setCopied] = useState(false)
  const [rotating, setRotating] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    toast.success("Postback URL copied")
    setTimeout(() => setCopied(false), 1500)
  }

  async function handleRotate() {
    if (!confirm("Rotate the token? The current postback URL will stop working immediately.")) {
      return
    }
    setRotating(true)
    try {
      const res = await rotateGlobalPostbackToken()
      setUrl(res.url)
      toast.success("Token rotated. Update your advertisers with the new URL.")
    } catch {
      toast.error("Failed to rotate token")
    } finally {
      setRotating(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Webhook className="h-5 w-5 text-brand-600" />
          Global Postback URL
        </CardTitle>
        <CardDescription>
          One inbound URL for every advertiser/network. When a conversion lands here, the matching
          publisher&apos;s own postback fires with their payout after your margin: instantly, or when you
          approve it (see below). Failed postbacks are retried automatically.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="globalPostback">Inbound URL (give this to advertisers)</Label>
          <div className="flex gap-2">
            <Input id="globalPostback" value={url} readOnly className="font-mono text-xs" />
            <Button type="button" variant="outline" size="icon" onClick={handleCopy} aria-label="Copy URL">
              {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Swap the macros for the network&apos;s own names. Put the network&apos;s macro for{" "}
            <code className="font-mono">sub1</code> into <code className="font-mono">click_id=</code>; that carries
            our click ID back. Build it for a specific network, test it and see every call on the{" "}
            <a href="/dashboard/postbacks" className="font-semibold text-brand-700 underline-offset-2 hover:underline">Postbacks page</a>.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={handleRotate} disabled={rotating} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            {rotating ? "Rotating..." : "Rotate Token"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
