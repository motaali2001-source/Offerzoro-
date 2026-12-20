"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Copy, Eye, EyeOff, KeyRound, Loader2, RefreshCw } from "lucide-react"
import { getMyPostbackSecret, regenerateMyPostbackSecret } from "@/app/actions/publisher"

/**
 * The publisher's secret key for {signature}. One key signs both their
 * conversion postbacks and their offerwall reward postbacks.
 */
export function PostbackSecretKey({ className = "" }: { className?: string }) {
  const [secret, setSecret] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    getMyPostbackSecret().then((r) => {
      if ("secret" in r && r.secret) setSecret(r.secret)
    })
  }, [])

  async function regenerate() {
    setBusy(true)
    try {
      const r = await regenerateMyPostbackSecret()
      if ("secret" in r && r.secret) {
        setSecret(r.secret)
        setShown(true)
        toast.success("New secret key made. Update it on your server: postbacks are signed with it from now on.")
      } else toast.error("Couldn't make a new key")
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  const masked = secret ? `${secret.slice(0, 8)}${"•".repeat(24)}` : ""

  return (
    <div className={`rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pz/15 text-pz-soft">
          <KeyRound className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-oz-ink">Secret key</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-oz-muted">
            Add <code className="font-mono text-pz-soft">{"{signature}"}</code> to your postback URL and check it on your server:{" "}
            <code className="font-mono text-oz-body">HMAC-SHA256(user_id + payout + transaction_id, secret key)</code>, as hex, using the
            values exactly as sent. Keep this key private.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-oz-ink/[0.08] bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.3))] px-3 py-2.5 font-mono text-[13.5px] text-oz-ink">
          {secret ? (shown ? secret : masked) : <Loader2 className="h-4 w-4 animate-spin text-oz-faint" />}
        </code>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={!secret}
            onClick={() => setShown((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-oz-ink/10 px-3 text-[13.5px] text-oz-body hover:bg-oz-ink/[0.06]"
          >
            {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {shown ? "Hide" : "Show"}
          </button>
          <button
            type="button"
            disabled={!secret}
            onClick={() => {
              if (!secret) return
              navigator.clipboard.writeText(secret)
              toast.success("Secret key copied")
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-oz-ink/10 px-3 text-[13.5px] text-oz-body hover:bg-oz-ink/[0.06]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>
          {confirming ? (
            <button
              type="button"
              disabled={busy}
              onClick={regenerate}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-oz-bad/15 px-3 text-[13.5px] font-medium text-oz-bad hover:bg-oz-bad/25"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Replace key
            </button>
          ) : (
            <button
              type="button"
              disabled={!secret}
              onClick={() => setConfirming(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-oz-ink/10 px-3 text-[13.5px] text-oz-body hover:bg-oz-ink/[0.06]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New key
            </button>
          )}
        </div>
      </div>
      {confirming && (
        <p className="mt-2 text-[13px] text-oz-bad">
          The old key stops working right away. Press Replace key to confirm.
        </p>
      )}
    </div>
  )
}
