"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, Loader2, PlugZap, ShieldCheck, Unplug, XCircle, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { disconnectGemiAd, saveGemiAdConnection, testGemiAdConnection, testGemiAdPostback, type NetworkEntry } from "@/app/actions/network-hub"
import { cn } from "@/lib/utils"

type Setup = NonNullable<NetworkEntry["gemiad"]>

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="block text-[12px] leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  )
}

export function GemiAdConnectDialog({ open, onOpenChange, setup }: { open: boolean; onOpenChange: (v: boolean) => void; setup: Setup | null }) {
  const router = useRouter()
  const [form, setForm] = useState({ apiKey: "", placementId: setup?.placementId ?? "", postbackSecret: "", countries: setup && setup.countries !== "all" ? setup.countries : "" })
  const [result, setResult] = useState<{ ok: boolean; text: string; sample?: string[] } | null>(null)
  const [busy, setBusy] = useState<"test" | "save" | "disconnect" | null>(null)
  const [, start] = useTransition()
  const set = (p: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...p }))
    setResult(null)
  }
  const input = { ...form, countries: form.countries.trim() || "all" }
  const ready = form.placementId.trim() && (form.apiKey.trim() || setup)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{setup ? "GemiAd connection" : "Connect GemiAd"}</DialogTitle>
          <DialogDescription>From your GemiAd publisher dashboard. Use the placement you made for OfferZoro.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="API key (Secret key)" hint={setup ? `Saved (${setup.keyHint}). Leave blank to keep it.` : "GemiAd → your placement → settings. If it only shows a Secret key, paste that here."}>
            <Input type="password" value={form.apiKey} onChange={(e) => set({ apiKey: e.target.value.trim() })} placeholder={setup ? "Leave blank to keep the saved key" : "Paste the API key or Secret key"} autoComplete="off" />
          </Field>
          <Field label="Placement ID" hint="GemiAd dashboard → your placement.">
            <Input value={form.placementId} onChange={(e) => set({ placementId: e.target.value.trim() })} placeholder="Placement ID" />
          </Field>
          <Field
            label="Postback secret (optional)"
            hint={setup?.secretSet ? "Saved. Leave blank to keep it." : "Only if GemiAd's postback settings give you a secret key. Leave blank otherwise: the token in the URL still protects it."}
          >
            <Input type="password" value={form.postbackSecret} onChange={(e) => set({ postbackSecret: e.target.value.trim() })} placeholder={setup?.secretSet ? "Leave blank to keep it" : "Optional"} autoComplete="off" />
          </Field>
          <Field label="Countries" hint="Blank = every country. Or a list like US, GB, IN.">
            <Input value={form.countries} onChange={(e) => set({ countries: e.target.value.toUpperCase() })} placeholder="All countries" />
          </Field>
          {result && (
            <div className={cn("flex gap-2.5 rounded-2xl p-3.5 text-[13px] ring-1 ring-inset", result.ok ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30" : "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30")}>
              {result.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <div className="min-w-0">
                <p className="font-medium">{result.text}</p>
                {result.sample?.map((s) => (
                  <p key={s} className="truncate text-[12px] text-[#4BE3B0]">
                    · {s}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {setup ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy !== null}
              className="text-[#FF8A80] hover:bg-[#FF8A80]/[0.12] hover:text-[#FF8A80]"
              onClick={async () => {
                if (!window.confirm("Disconnect GemiAd? Its offers leave every wall until you connect it again.")) return
                setBusy("disconnect")
                const r = await disconnectGemiAd()
                setBusy(null)
                toast.success(r.message)
                onOpenChange(false)
                start(() => router.refresh())
              }}
            >
              {busy === "disconnect" ? <Loader2 className="animate-spin" /> : <Unplug />} Disconnect
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!ready || busy !== null}
              onClick={async () => {
                setBusy("test")
                const r = await testGemiAdConnection(input)
                setBusy(null)
                setResult(r.ok ? { ok: true, text: `${r.total.toLocaleString("en-US")} offers ready${r.skipped ? ` (${r.skipped} skipped)` : ""}.`, sample: r.sample } : { ok: false, text: r.message })
              }}
            >
              {busy === "test" ? <Loader2 className="animate-spin" /> : <Zap />} Test
            </Button>
            <Button
              type="button"
              disabled={!ready || busy !== null}
              onClick={async () => {
                setBusy("save")
                const r = await saveGemiAdConnection(input)
                setBusy(null)
                if (!r.ok) return setResult({ ok: false, text: r.message })
                toast.success(r.message)
                onOpenChange(false)
                start(() => router.refresh())
              }}
            >
              {busy === "save" ? <Loader2 className="animate-spin" /> : <PlugZap />} {setup ? "Save and sync" : "Connect and sync"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function GemiAdPanel({ n, onEdit, postback }: { n: NetworkEntry; onEdit: () => void; postback?: React.ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null)
  const s = n.gemiad
  if (!s) {
    return (
      <div className="mt-4 rounded-2xl bg-[#8B6CFF]/[0.1] p-4 ring-1 ring-inset ring-[#8B6CFF]/10">
        <p className="text-[14px] font-semibold text-ink">Connect GemiAd to pull its offers</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          You need the placement ID and its API key from the GemiAd dashboard. OfferZoro fetches the offers and keeps them in sync every 30 minutes (GemiAd allows 5
          requests a minute, so Test once and then Connect).
        </p>
        <Button size="sm" className="mt-3" onClick={onEdit}>
          <PlugZap /> Connect GemiAd
        </Button>
      </div>
    )
  }
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-white/[0.03] px-4 py-3 text-[12.5px] text-muted-foreground ring-1 ring-inset ring-ink/[0.05]">
        <span>
          Placement <b className="font-mono font-semibold text-ink">{s.placementId}</b>
        </span>
        <span>
          API key <b className="font-mono font-semibold text-ink">{s.keyHint}</b>
        </span>
        <span>{s.secretSet ? "Postback secret saved" : "No postback secret (token only)"}</span>
        <span>{s.countries === "all" ? "All countries" : s.countries.split(",").join(", ")}</span>
        <button type="button" onClick={onEdit} className="ml-auto font-semibold text-[#B9A9FF] hover:underline">
          Edit
        </button>
      </div>
      <div className="rounded-2xl p-4 ring-1 ring-inset ring-ink/[0.06]">
        <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <ShieldCheck className="h-4 w-4 text-[#4BE3B0]" /> Postback
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12.5px] leading-relaxed text-muted-foreground marker:font-semibold marker:text-ink">
          <li>
            In GemiAd → your <b className="font-semibold text-ink">placement</b> → <b className="font-semibold text-ink">Postback</b>, paste the URL below.
          </li>
          <li>
            GemiAd adds its own parameters (user ID, offer, payout, transaction). If its settings ask you to build the URL with macros, add them after the token,
            e.g. <span className="font-mono text-[11.5px]">&amp;userId={"{userId}"}&amp;offerId={"{offerId}"}&amp;payout={"{payout}"}&amp;transactionId={"{transactionId}"}</span>.
          </li>
        </ol>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          The user ID GemiAd sends back is OfferZoro&apos;s click ID (it goes in the offer link&apos;s [USER_ID]). The completed offer must match the clicked one, and a
          chargeback status or negative payout undoes the conversion.
        </p>
        {postback && <div className="mt-3">{postback}</div>}
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          {n.lastPostback ? (
            <>
              Last postback <b className="font-semibold text-ink">{new Date(n.lastPostback.at).toLocaleString()}</b> · {n.lastPostback.outcome}
              {n.lastPostback.message ? ` · ${n.lastPostback.message}` : ""}
            </>
          ) : (
            "No postback from GemiAd yet."
          )}
        </p>
        {check && <p className={cn("mt-2 rounded-xl px-3 py-2 text-[12.5px]", check.ok ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" : "bg-[#FF8A80]/[0.12] text-[#FF8A80]")}>{check.text}</p>}
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            const r = await testGemiAdPostback()
            setBusy(false)
            setCheck({ ok: r.ok, text: r.message })
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Zap />} Check postback
        </Button>
      </div>

    </div>
  )
}
