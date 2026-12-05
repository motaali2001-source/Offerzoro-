"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { testPublisherPostback } from "@/app/actions/publisher"
import { CheckCircle2, Loader2, Send, XCircle } from "lucide-react"

export function PublisherPostbackTest() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ status: string; response: string; url: string | null } | null>(null)

  async function runTest() {
    setLoading(true)
    setResult(null)
    try {
      const response = await testPublisherPostback()
      setResult({
        status: response.status || (response.success ? "sent" : "failed"),
        response: response.response || response.message || response.error || "Test failed",
        url: response.url || null,
      })
    } catch (error) {
      setResult({ status: "failed", response: error instanceof Error ? error.message : "Test failed", url: null })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-brand-100 bg-brand-50/50 p-4">
      <div>
        <p className="text-sm font-medium text-[#1C1442]">Test your postback</p>
        <p className="text-xs leading-relaxed text-muted-foreground">Sends a $1 test conversion to your configured URL and records it in Recent Postbacks. This does not represent a real user conversion.</p>
      </div>
      <Button type="button" onClick={runTest} disabled={loading} className="min-h-11">
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        {loading ? "Sending test..." : "Send $1 test postback"}
      </Button>
      {result && (
        <div className="flex items-start gap-2 text-sm">
          {result.status === "sent" ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 text-red-600" />}
          <div className="min-w-0">
            <Badge variant={result.status === "sent" ? "success" : "destructive"} className="capitalize">{result.status}</Badge>
            <p className="mt-1 break-words text-xs text-muted-foreground">{result.response}</p>
          </div>
        </div>
      )}
    </div>
  )
}
