"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { updatePublisherPostbackUrl, testPublisherPostback } from "@/app/actions/publisher"
import { toast } from "sonner"
import { Loader2, Save, Webhook, TestTube, CheckCircle2, AlertCircle, Copy } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { PUBLISHER_MACROS as MACROS } from "@/lib/postback/macros"
import { PostbackSecretKey } from "@/components/publisher/postback-secret-key"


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
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="postbackUrl" className="text-[14px] font-medium text-oz-muted">
          Endpoint
        </Label>
        <textarea
          id="postbackUrl"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          rows={3}
          spellCheck={false}
          placeholder="https://yourtracker.com/postback?cid={click_id}&payout={payout}&s1={sub1}"
          className="w-full resize-none rounded-2xl border border-oz-ink/10 bg-oz-canvas px-4 py-3.5 font-mono text-[14px] leading-relaxed text-oz-ink outline-none placeholder:text-oz-ghost focus:border-pz focus:ring-4 focus:ring-pz/20"
        />
        <p className="text-[13.5px] leading-relaxed text-oz-faint">
          We call this URL from our server when a conversion of yours is approved. <code className="font-mono text-oz-body">{"{click_id}"}</code> is the click ID
          on your tracking link and <code className="font-mono text-oz-body">{"{sub1}"}</code>–<code className="font-mono text-oz-body">{"{sub5}"}</code> are your Sub
          IDs. Leave it empty to turn postbacks off.
        </p>
      </div>

      <div>
        <p className="text-[14px] font-medium text-oz-muted">Tap a macro to add it</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {MACROS.map((m) => (
            <button
              key={m.token}
              type="button"
              onClick={() => insertMacro(m.token)}
              title={m.desc}
              className="rounded-full border border-oz-ink/10 bg-oz-ink/[0.04] px-2.5 py-1 font-mono text-[12.5px] text-pz-soft transition-colors hover:border-pz/50 hover:bg-pz/15 hover:text-oz-ink"
            >
              {m.token}
            </button>
          ))}
        </div>
      </div>

      <PostbackSecretKey />

      <div className="flex flex-col gap-2 border-t border-oz-ink/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-[13.5px] text-oz-faint">
          <Webhook className="h-3.5 w-3.5" />
          {currentUrl ? <span className="font-medium text-oz-good">Saved and active</span> : "Not saved yet"}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="frost" disabled={!url || testing} onClick={handleTest} className="h-11 flex-1 rounded-full px-5 sm:flex-none">
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <TestTube className="h-4 w-4" />}
            Send test
          </Button>
          <Button type="submit" disabled={loading} variant="bright" className="h-11 flex-1 rounded-full px-5 font-semibold sm:flex-none">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save URL
          </Button>
        </div>
      </div>

      {/* Test result */}
      <Dialog open={showTestModal} onOpenChange={setShowTestModal}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto rounded-[26px] border border-oz-ink/10 bg-oz-surface">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-oz-ink">
              {testResult?.success ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-oz-good" />
                  Test postback delivered
                </>
              ) : (
                <>
                  <AlertCircle className="h-5 w-5 text-oz-bad" />
                  Test postback failed
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {testResult?.success ? "Your endpoint received the test data." : "There was a problem sending the test postback."}
            </DialogDescription>
          </DialogHeader>

          {testResult && (
            <div className="space-y-3">
              {testResult.status && (
                <div className="rounded-2xl bg-oz-ink/[0.04] p-3.5">
                  <p className="text-[14px] font-medium text-oz-muted">HTTP status</p>
                  <p className="mt-1 font-mono text-[14px] text-oz-good">
                    {testResult.status} {testResult.statusText}
                  </p>
                </div>
              )}

              {testResult.error && (
                <div className="rounded-2xl border border-oz-bad/30 bg-oz-bad/10 p-3.5">
                  <p className="text-[14px] font-medium text-oz-bad">Error</p>
                  <p className="mt-1 font-mono text-[14px] text-oz-bad">{testResult.error}</p>
                </div>
              )}

              {testResult.url && (
                <div className="rounded-2xl bg-oz-ink/[0.04] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-medium text-oz-muted">URL we called</p>
                      <p className="mt-1 break-all font-mono text-[13px] text-oz-body">{testResult.url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(testResult.url)}
                      className="shrink-0 rounded-full p-2 text-oz-muted hover:bg-oz-ink/10 hover:text-oz-ink"
                      title="Copy to clipboard"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {testResult.macros && (
                <div className="rounded-2xl bg-oz-ink/[0.04] p-3.5">
                  <p className="text-[14px] font-medium text-oz-muted">Values sent</p>
                  <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                    {Object.entries(testResult.macros).map(([key, value]) => (
                      <div key={key} className="flex justify-between gap-3 font-mono text-[13px]">
                        <span className="text-oz-faint">{key}</span>
                        <span className="truncate font-medium text-oz-ink">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={() => setShowTestModal(false)} variant="bright" className="h-11 w-full rounded-full font-semibold">
                Done
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </form>
  )
}
