"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { updatePublisherPostbackUrl, testPublisherPostback } from "@/app/actions/publisher"
import { toast } from "sonner"
import { Loader2, Save, Webhook, TestTube, CheckCircle2, AlertCircle, Copy } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { PUBLISHER_MACROS as MACROS } from "@/lib/postback/macros"


export function PublisherPostbackForm({ currentUrl }: { currentUrl?: string | null }) {
  const [loading, setLoading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [url, setUrl] = useState(currentUrl || "")
  const [testResult, setTestResult] = useState<any>(null)
  const [showTestModal, setShowTestModal] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await updatePublisherPostbackUrl(url)
      toast.success("Postback URL saved")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save postback URL")
    } finally {
      setLoading(false)
    }
  }

  async function handleTest() {
    if (!url) {
      toast.error("Please configure a postback URL first")
      return
    }
    setTesting(true)
    try {
      const result = await testPublisherPostback()
      setTestResult(result)
      setShowTestModal(true)
      if (result.success) {
        toast.success("Test postback sent successfully")
      } else {
        toast.error(result.error || "Test postback failed")
      }
    } catch (error) {
      toast.error("Failed to test postback")
      console.error(error)
    } finally {
      setTesting(false)
    }
  }

  function insertMacro(token: string) {
    setUrl((u) => u + token)
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text)
    toast.success("Copied to clipboard")
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="postbackUrl">Your Postback (S2S) URL</Label>
        <Input
          id="postbackUrl"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://yourtracker.com/postback?cid={click_id}&payout={payout}&s1={sub1}"
          className="font-mono text-sm"
        />
        <p className="text-xs text-muted-foreground">
          We call this URL from our server when a conversion of yours is approved.{" "}
          <code className="font-mono">{"{click_id}"}</code> is the click ID you put on your tracking link, and{" "}
          <code className="font-mono">{"{sub1}"}</code>–<code className="font-mono">{"{sub5}"}</code> are your Sub IDs. Leave blank to turn it off.
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-[#1C1442]">Available macros (click to insert)</p>
        <div className="flex flex-wrap gap-1.5">
          {MACROS.map((m) => (
            <button
              key={m.token}
              type="button"
              onClick={() => insertMacro(m.token)}
              title={m.desc}
              className="rounded border bg-muted px-2 py-0.5 font-mono text-[11px] text-[#1C1442]/80 hover:bg-muted/70"
            >
              {m.token}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#1C1442]/[0.07] pt-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Webhook className="h-3.5 w-3.5" />
          {currentUrl ? (
            <Badge variant="outline" className="bg-green-100 text-green-700 border-green-200">
              Active
            </Badge>
          ) : (
            <span>Not configured</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!url || testing}
            onClick={handleTest}
            className="gap-2"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <TestTube className="h-4 w-4" />}
            Test Postback
          </Button>
          <Button type="submit" disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Postback URL
          </Button>
        </div>
      </div>

      {/* Test Result Modal */}
      <Dialog open={showTestModal} onOpenChange={setShowTestModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {testResult?.success ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  Test Postback Successful
                </>
              ) : (
                <>
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  Test Postback Failed
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {testResult?.success
                ? "Your postback webhook received the test data successfully."
                : "There was an issue sending the test postback."}
            </DialogDescription>
          </DialogHeader>

          {testResult && (
            <div className="space-y-4">
              {testResult.status && (
                <div className="rounded-lg bg-muted p-3">
                  <p className="text-sm font-medium">HTTP Status</p>
                  <p className="font-mono text-sm text-green-600">{testResult.status} {testResult.statusText}</p>
                </div>
              )}

              {testResult.error && (
                <div className="rounded-lg bg-red-50 p-3 border border-red-200">
                  <p className="text-sm font-medium text-red-900">Error</p>
                  <p className="font-mono text-sm text-red-700">{testResult.error}</p>
                </div>
              )}

              {testResult.url && (
                <div className="rounded-lg bg-muted p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="text-sm font-medium mb-1">Test URL Called</p>
                      <p className="font-mono text-xs break-all text-muted-foreground">
                        {testResult.url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(testResult.url)}
                      className="flex-shrink-0 p-1 hover:bg-muted-foreground/10 rounded"
                      title="Copy to clipboard"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {testResult.macros && (
                <div className="rounded-lg bg-muted p-3">
                  <p className="text-sm font-medium mb-2">Test Macros Sent</p>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {Object.entries(testResult.macros).map(([key, value]) => (
                      <div key={key} className="flex justify-between text-xs font-mono">
                        <span className="text-muted-foreground">{key}:</span>
                        <span className="text-foreground font-medium">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={() => setShowTestModal(false)} className="w-full">
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </form>
  )
}
