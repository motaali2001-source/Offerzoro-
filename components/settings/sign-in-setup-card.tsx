"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Copy, Loader2, Mail, PlugZap, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { checkEmailServer, sendMeATestEmail, type SignInSetup } from "@/app/actions/sign-in-setup"
import { cn } from "@/lib/utils"

function StatusPill({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        on ? "bg-emerald-500/12 text-[#4BE3B0] dark:text-emerald-400" : "bg-amber-500/12 text-[#FFC857] dark:text-amber-400",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", on ? "bg-emerald-500" : "bg-amber-500")} aria-hidden="true" />
      {on ? "On" : "Not set up"}
    </span>
  )
}

const seconds = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)

export function SignInSetupCard({ setup }: { setup: SignInSetup }) {
  const router = useRouter()
  const [checking, setChecking] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const check = async () => {
    setChecking(true)
    setResult(null)
    try {
      const r = await checkEmailServer()
      setResult(r.ok ? { ok: true, text: `Connected to ${setup.email.host} as ${setup.email.from}.` } : { ok: false, text: r.error ?? "Couldn't connect." })
    } catch {
      setResult({ ok: false, text: "Couldn't run the check. Please try again." })
    } finally {
      setChecking(false)
    }
  }

  const sendTest = async () => {
    setSending(true)
    setResult(null)
    try {
      const r = await sendMeATestEmail()
      if (r.ok) {
        const took = typeof r.ms === "number" ? ` Hostinger accepted it in ${seconds(r.ms)}.` : ""
        setResult({ ok: true, text: `Sent to ${r.to}.${took} Check the inbox (and spam, the first time).` })
        toast.success("Test email sent")
      } else {
        setResult({ ok: false, text: r.error ?? "The email wasn't sent." })
      }
      // Shows the new row in Email delivery below.
      router.refresh()
    } catch {
      setResult({ ok: false, text: "Couldn't send. Please try again." })
    } finally {
      setSending(false)
    }
  }

  const copyOrigin = async () => {
    await navigator.clipboard.writeText(setup.google.origin)
    setCopied(true)
    toast.success("Copied")
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-[#B9A9FF]" />
          Sign-in and email
        </CardTitle>
        <CardDescription>
          Email codes verify new publishers and confirm every publisher sign-in. Google sign-in lets publishers skip the password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <section className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Email codes</p>
            <StatusPill on={setup.email.on} />
          </div>
          {setup.email.on ? (
            <p className="text-sm text-muted-foreground">
              Sending from <span className="font-medium text-foreground">{setup.email.from}</span> through {setup.email.host} (port {setup.email.port}).
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Missing in Vercel: <span className="font-mono text-foreground">{setup.email.missing.join(", ") || "nothing"}</span>. Add{" "}
              {setup.email.missing.length === 1 ? "it" : "them"} under Settings → Environment Variables, then redeploy. Until then, publishers sign in with
              email and password only.
            </p>
          )}
          {setup.email.on && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={check} disabled={checking || sending} className="gap-2">
                {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
                Check connection
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={sendTest} disabled={checking || sending} className="gap-2">
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send me a test email
              </Button>
            </div>
          )}
          {result && (
            <p role="status" className={cn("text-sm", result.ok ? "text-[#4BE3B0] dark:text-emerald-400" : "text-[#FF8A80] dark:text-red-400")}>
              {result.text}
            </p>
          )}
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Continue with Google</p>
            <StatusPill on={setup.google.on} />
          </div>
          {setup.google.on ? (
            <p className="text-sm text-muted-foreground">
              Using the Google client ending <span className="font-mono text-foreground">{setup.google.clientIdEnd}</span>. The button shows on the sign-in and
              sign-up pages.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Create an OAuth client (type Web application) in Google Cloud, add this as an authorized JavaScript origin, and put its Client ID in Vercel as{" "}
              <span className="font-mono text-foreground">GOOGLE_CLIENT_ID</span>.
            </p>
          )}
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs">{setup.google.origin}</code>
            <Button type="button" variant="outline" size="icon" onClick={copyOrigin} aria-label="Copy the JavaScript origin">
              {copied ? <Check className="h-4 w-4 text-[#4BE3B0]" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </section>
      </CardContent>
    </Card>
  )
}
