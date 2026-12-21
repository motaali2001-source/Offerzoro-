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
    <div className={`rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C5CFF]/15 text-[#C2B6FF]">
          <KeyRound className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-white">Secret key</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/55">
            Add <code className="font-mono text-[#C2B6FF]">{"{signature}"}</code> to your postback URL and check it on your server:{" "}
            <code className="font-mono text-white/75">HMAC-SHA256(user_id + payout + transaction_id, secret key)</code>, as hex, using the
            values exactly as sent. Keep this key private.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2.5 font-mono text-[12.5px] text-white/85">
          {secret ? (shown ? secret : masked) : <Loader2 className="h-4 w-4 animate-spin text-white/40" />}
        </code>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={!secret}
            onClick={() => setShown((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/10 px-3 text-[12.5px] text-white/75 hover:bg-white/[0.06]"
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
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/10 px-3 text-[12.5px] text-white/75 hover:bg-white/[0.06]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>
          {confirming ? (
            <button
              type="button"
              disabled={busy}
              onClick={regenerate}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FF6B6B]/15 px-3 text-[12.5px] font-medium text-[#FF9C9C] hover:bg-[#FF6B6B]/25"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Replace key
            </button>
          ) : (
            <button
              type="button"
              disabled={!secret}
              onClick={() => setConfirming(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/10 px-3 text-[12.5px] text-white/75 hover:bg-white/[0.06]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New key
            </button>
          )}
        </div>
      </div>
      {confirming && (
        <p className="mt-2 text-[12px] text-[#FF9C9C]">
          The old key stops working right away. Press Replace key to confirm.
        </p>
      )}
    </div>
  )
}
