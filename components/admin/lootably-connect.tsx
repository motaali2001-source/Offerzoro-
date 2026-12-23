"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, Loader2, PlugZap, ShieldCheck, Unplug, XCircle, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { disconnectLootably, saveLootablyConnection, setLootablyCreditPending, testLootablyConnection, testLootablyPostback, testLootablyWebhook, type NetworkEntry } from "@/app/actions/network-hub"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

type Setup = NonNullable<NetworkEntry["lootably"]>

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="block text-[12px] leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  )
}

export function LootablyConnectDialog({ open, onOpenChange, setup }: { open: boolean; onOpenChange: (v: boolean) => void; setup: Setup | null }) {
  const router = useRouter()
  const [form, setForm] = useState({ apiKey: "", placementId: setup?.placementId ?? "", postbackSecret: "", webhookSecret: "", countries: setup && setup.countries !== "all" ? setup.countries : "" })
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
          <DialogTitle>{setup ? "Lootably connection" : "Connect Lootably"}</DialogTitle>
          <DialogDescription>From your Lootably publisher account. Use the placement you made for OfferZoro.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="API key" hint={setup ? `Saved (${setup.keyHint}). Leave blank to keep it.` : "Lootably → Offers API → Your API key."}>
            <Input type="password" value={form.apiKey} onChange={(e) => set({ apiKey: e.target.value.trim() })} placeholder={setup ? "Leave blank to keep the saved key" : "Paste the API key"} autoComplete="off" />
          </Field>
          <Field label="Placement ID" hint="Lootably → Placements (also shown on the Offers API page).">
            <Input value={form.placementId} onChange={(e) => set({ placementId: e.target.value.trim() })} placeholder="e.g. cm…" />
          </Field>
          <Field
            label="Postback Secret"
            hint={setup?.secretSet ? "Saved. Leave blank to keep it." : "Lootably → Placements → this placement → Postback → Postback Secret. Every postback's hash is checked with it."}
          >
            <Input type="password" value={form.postbackSecret} onChange={(e) => set({ postbackSecret: e.target.value.trim() })} placeholder={setup?.secretSet ? "Leave blank to keep it" : "Paste the Postback Secret"} autoComplete="off" />
          </Field>
          <Field
            label="Webhook Secret"
            hint={setup?.webhookSecretSet ? "Saved. Leave blank to keep it." : "Lootably → Placements → this placement → Webhooks → Webhook Secret. Needed for Conversion Webhooks."}
          >
            <Input type="password" value={form.webhookSecret} onChange={(e) => set({ webhookSecret: e.target.value.trim() })} placeholder={setup?.webhookSecretSet ? "Leave blank to keep it" : "Paste the Webhook Secret"} autoComplete="off" />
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
                if (!window.confirm("Disconnect Lootably? Its offers leave every wall until you connect it again.")) return
                setBusy("disconnect")
                const r = await disconnectLootably()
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
                const r = await testLootablyConnection(input)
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
                const r = await saveLootablyConnection(input)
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

export function LootablyPanel({ n, onEdit, postback, webhook }: { n: NetworkEntry; onEdit: () => void; postback?: React.ReactNode; webhook?: React.ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null)
  const [wbusy, setWbusy] = useState(false)
  const [wcheck, setWcheck] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startPending] = useTransition()
  const router = useRouter()
  const s = n.lootably
  if (!s) {
    return (
      <div className="mt-4 rounded-2xl bg-[#8B6CFF]/[0.1] p-4 ring-1 ring-inset ring-[#8B6CFF]/10">
        <p className="text-[14px] font-semibold text-ink">Connect Lootably to pull its offers</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          You need the API key and placement ID from Lootably&apos;s Offers API page, and the placement&apos;s Postback Secret. OfferZoro fetches the offers, keeps them
          in sync every 30 minutes and checks every postback&apos;s hash.
        </p>
        <Button size="sm" className="mt-3" onClick={onEdit}>
          <PlugZap /> Connect Lootably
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
        <span className={s.secretSet || s.webhookSecretSet ? "" : "font-semibold text-[#FF8A80]"}>
          {s.secretSet ? "Postback Secret saved" : "No Postback Secret"} · {s.webhookSecretSet ? "Webhook Secret saved" : "No Webhook Secret"}
        </span>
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
            In Lootably → <b className="font-semibold text-ink">Placements</b> → this placement → <b className="font-semibold text-ink">Postback</b>, paste the URL below.
          </li>
          <li>Copy that page&apos;s <b className="font-semibold text-ink">Postback Secret</b> into the connection here (Edit), so every postback&apos;s hash can be checked.</li>
          <li>Optional: set Postback Retries to 3–5, so a failed postback is sent again.</li>
        </ol>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          The user ID Lootably sends back is OfferZoro&apos;s click ID. The completed offer must match the clicked one, status 0 (chargeback) undoes the conversion, and
          Lootably gets &quot;1&quot; when it&apos;s handled.
        </p>
        {postback && <div className="mt-3">{postback}</div>}
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          {n.lastPostback ? (
            <>
              Last postback <b className="font-semibold text-ink">{new Date(n.lastPostback.at).toLocaleString()}</b> · {n.lastPostback.outcome}
              {n.lastPostback.message ? ` · ${n.lastPostback.message}` : ""}
            </>
          ) : (
            "No postback from Lootably yet."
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
            const r = await testLootablyPostback()
            setBusy(false)
            setCheck({ ok: r.ok, text: r.message })
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Zap />} Check postback
        </Button>
      </div>

      <div className="rounded-2xl p-4 ring-1 ring-inset ring-ink/[0.06]">
        <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <ShieldCheck className="h-4 w-4 text-[#4BE3B0]" /> Conversion Webhooks <span className="font-normal text-muted-foreground">(alternative to the postback)</span>
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12.5px] leading-relaxed text-muted-foreground marker:font-semibold marker:text-ink">
          <li>
            In Lootably → <b className="font-semibold text-ink">Placements</b> → this placement → <b className="font-semibold text-ink">Webhooks</b>, paste the URL below into{" "}
            <b className="font-semibold text-ink">Approved</b>, <b className="font-semibold text-ink">Pending</b> and <b className="font-semibold text-ink">Rejected</b>.
          </li>
          <li>Copy that page&apos;s <b className="font-semibold text-ink">Webhook Secret</b> into the connection here (Edit). Every webhook&apos;s secret header is checked.</li>
        </ol>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          Approved credits the publisher, Rejected takes it back. You can keep the postback on too: the same conversion is counted once.
        </p>
        {webhook && <div className="mt-3">{webhook}</div>}
        <div className="mt-3 flex items-start gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-ink/[0.05]">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">Credit pending conversions</p>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              {s.creditPending ? "On: credited when Lootably says pending; a later rejection takes it back." : "Off: pending is logged, and the publisher is credited when Lootably approves."}
            </p>
          </div>
          <Switch
            checked={s.creditPending}
            disabled={pending}
            aria-label="Credit pending conversions"
            onCheckedChange={(v) =>
              startPending(async () => {
                const r = await setLootablyCreditPending(v)
                if (r.ok) toast.success(r.message)
                else toast.error(r.message)
                router.refresh()
              })
            }
          />
        </div>
        {wcheck && <p className={cn("mt-2 rounded-xl px-3 py-2 text-[12.5px]", wcheck.ok ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" : "bg-[#FF8A80]/[0.12] text-[#FF8A80]")}>{wcheck.text}</p>}
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          disabled={wbusy}
          onClick={async () => {
            setWbusy(true)
            const r = await testLootablyWebhook()
            setWbusy(false)
            setWcheck({ ok: r.ok, text: r.message })
          }}
        >
          {wbusy ? <Loader2 className="animate-spin" /> : <Zap />} Check webhook
        </Button>
      </div>
    </div>
  )
}
