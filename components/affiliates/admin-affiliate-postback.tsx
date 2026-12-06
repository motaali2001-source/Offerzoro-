"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { setPublisherPostbackUrl } from "@/app/actions/publisher-admin"
import { toast } from "sonner"
import { Loader2, Save, Webhook } from "lucide-react"

const MACROS = ["{click_id}", "{payout}", "{offer_id}", "{txn_id}", "{status}", "{currency}"]

export function AdminAffiliatePostback({
  affiliateId,
  currentUrl,
}: {
  affiliateId: number
  currentUrl?: string | null
}) {
  const [loading, setLoading] = useState(false)
  const [url, setUrl] = useState(currentUrl || "")

  async function handleSave() {
    const trimmed = url.trim()
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      toast.error("Postback URL must start with http:// or https://")
      return
    }
    setLoading(true)
    try {
      const res = await setPublisherPostbackUrl(affiliateId, trimmed)
      if ("error" in res) {
        toast.error(res.error)
        return
      }
      toast.success(trimmed ? "Publisher postback URL updated" : "Postback URL removed")
    } catch {
      toast.error("Failed to update postback URL")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-primary" />
          Publisher Postback URL
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="admin-postback">S2S Postback URL (override)</Label>
          <Input
            id="admin-postback"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://publisher.com/postback?cid={click_id}&payout={payout}"
            className="font-mono text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Fired automatically when this publisher&apos;s conversions are approved. Set or
            override the publisher&apos;s own URL here.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MACROS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setUrl((u) => u + m)}
              className="rounded border bg-muted px-2 py-0.5 font-mono text-[11px] hover:bg-muted/70"
            >
              {m}
            </button>
          ))}
        </div>
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
