"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, ChevronDown, Loader2, Lock, PlugZap, ShieldCheck, Unplug, XCircle, Zap } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { disconnectTorox, saveToroxConnection, saveToroxPostbackIps, testToroxConnection, testToroxPostback, type NetworkEntry } from "@/app/actions/network-hub"
import { cn } from "@/lib/utils"

type Setup = NonNullable<NetworkEntry["setup"]>

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="block text-[12px] leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  )
}

export function ToroxConnectDialog({ open, onOpenChange, setup }: { open: boolean; onOpenChange: (v: boolean) => void; setup: Setup | null }) {
  const router = useRouter()
  const [form, setForm] = useState({
    pubId: setup?.pubId ?? "",
    appId: setup?.appId ?? "",
    secretKey: "",
    countries: setup?.countries && setup.countries !== "all" ? setup.countries : "",
    platform: setup?.platform ?? "all",
    apiUrl: setup?.apiUrl ?? "",
  })
  const [advanced, setAdvanced] = useState(!!(setup?.apiUrl || (setup?.countries && setup.countries !== "all")))
  const [result, setResult] = useState<{ ok: boolean; text: string; sample?: string[] } | null>(null)
  const [busy, setBusy] = useState<"test" | "save" | "disconnect" | null>(null)
  const [, start] = useTransition()
  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }))
    setResult(null)
  }
  const input = { ...form, countries: form.countries.trim() || "all" }
  const ready = form.pubId.trim() && form.appId.trim() && (form.secretKey.trim() || setup)

  async function test() {
    setBusy("test")
    const r = await testToroxConnection(input)
    setBusy(null)
    setResult(
      r.ok
        ? { ok: true, text: `Connected to ${r.endpoint}: ${r.total.toLocaleString("en-US")} offers ready${r.skipped ? ` (${r.skipped} without a link skipped)` : ""}.`, sample: r.sample }
        : { ok: false, text: r.message },
    )
  }

  async function save() {
    setBusy("save")
    const r = await saveToroxConnection(input)
    setBusy(null)
    if (!r.ok) {
      setResult({ ok: false, text: r.message })
      return
    }
    toast.success(r.message)
    onOpenChange(false)
    start(() => router.refresh())
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Torox? Its offers leave every wall until you connect it again.")) return
    setBusy("disconnect")
    const r = await disconnectTorox()
    setBusy(null)
    toast.success(r.message)
    onOpenChange(false)
    start(() => router.refresh())
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{setup ? "Torox connection" : "Connect Torox"}</DialogTitle>
          <DialogDescription>
            From your Torox publisher account. Each App Placement has its own feed, so use the placement made for OfferZoro.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Publisher ID" hint="Torox → Account (pubid)">
              <Input value={form.pubId} onChange={(e) => set({ pubId: e.target.value.replace(/\D/g, "") })} inputMode="numeric" placeholder="e.g. 12345" />
            </Field>
            <Field label="App ID" hint="Torox → App Placements (appid)">
              <Input value={form.appId} onChange={(e) => set({ appId: e.target.value.replace(/\D/g, "") })} inputMode="numeric" placeholder="e.g. 6789" />
            </Field>
          </div>
          <Field label="App Key (secret key)" hint={setup ? `Saved (${setup.keyHint}). Leave blank to keep it.` : "Same page as the App ID. Used for the offer feed and to check every postback's signature."}>
            <Input
              type="password"
              value={form.secretKey}
              onChange={(e) => set({ secretKey: e.target.value.trim() })}
              placeholder={setup ? "Leave blank to keep the saved key" : "Paste the App Key"}
              autoComplete="off"
            />
          </Field>

          <button type="button" onClick={() => setAdvanced((v) => !v)} className="flex items-center gap-1 text-[13px] font-semibold text-[#B9A9FF]">
            <ChevronDown className={cn("h-4 w-4 transition-transform", advanced && "rotate-180")} /> Advanced
          </button>
          {advanced && (
            <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-inset ring-ink/[0.05]">
              <Field label="Countries" hint="Blank = every country Torox has. Or a list like US, GB, IN to fetch those only.">
                <Input value={form.countries} onChange={(e) => set({ countries: e.target.value.toUpperCase() })} placeholder="All countries" />
              </Field>
              <Field label="Platform">
                <div className="flex gap-1.5">
                  {(["all", "mobile", "desktop"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => set({ platform: p })}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-[13px] font-semibold capitalize ring-1 ring-inset",
                        form.platform === p ? "bg-[#8B6CFF]/25 text-white ring-[#8B6CFF]/60" : "bg-[#0C0C12] text-ink/70 ring-ink/10 hover:text-ink",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="API URL" hint="Only if Torox gave you a different endpoint. Blank uses the standard offers API.">
                <Input value={form.apiUrl} onChange={(e) => set({ apiUrl: e.target.value.trim() })} placeholder="https://www.offertoro.com/api/" />
              </Field>
            </div>
          )}

          {result && (
            <div
              className={cn(
                "flex gap-2.5 rounded-2xl p-3.5 text-[13px] ring-1 ring-inset",
                result.ok ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30" : "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30",
              )}
            >
              {result.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <div className="min-w-0">
                <p className="font-medium">{result.text}</p>
                {result.sample && result.sample.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-[12px] text-[#4BE3B0]">
                    {result.sample.map((s) => (
                      <li key={s} className="truncate">
                        · {s}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {setup ? (
            <Button type="button" variant="ghost" disabled={busy !== null} onClick={disconnect} className="text-[#FF8A80] hover:bg-[#FF8A80]/[0.12] hover:text-[#FF8A80]">
              {busy === "disconnect" ? <Loader2 className="animate-spin" /> : <Unplug />} Disconnect
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={!ready || busy !== null} onClick={test}>
              {busy === "test" ? <Loader2 className="animate-spin" /> : <Zap />} Test
            </Button>
            <Button type="button" disabled={!ready || busy !== null} onClick={save}>
              {busy === "save" ? <Loader2 className="animate-spin" /> : <PlugZap />} {setup ? "Save and sync" : "Connect and sync"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Only accept postbacks from Torox's postback IP (Torox: "the ONLY IP we'll be sending postbacks from"). */
function IpLock({ ipLock, ips }: { ipLock: boolean; ips: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(ips.split(",").join(", "))
  const save = (next: { ipLock: boolean; ips?: string }) =>
    start(async () => {
      const r = await saveToroxPostbackIps(next)
      if (r.ok) {
        toast.success(r.message)
        setEditing(false)
        router.refresh()
      } else toast.error(r.message)
    })
  return (
    <div className="mt-3 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-ink/[0.05]">
      <div className="flex items-start gap-3">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink">Only accept postbacks from Torox&apos;s IP</p>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            {ipLock ? "On" : "Off"} · {ips.split(",").join(", ")}{" "}
            {!editing && (
              <button type="button" className="font-semibold text-[#B9A9FF] hover:underline" onClick={() => setEditing(true)}>
                Change
              </button>
            )}
          </p>
        </div>
        <Switch checked={ipLock} disabled={pending} onCheckedChange={(v) => save({ ipLock: v })} aria-label="Only accept postbacks from Torox's IP" />
      </div>
      {editing && (
        <div className="mt-2 flex gap-2 pl-7">
          <Input value={value} onChange={(e) => setValue(e.target.value)} className="h-9 font-mono text-[12.5px]" aria-label="Torox postback IPs" />
          <Button size="sm" disabled={pending} onClick={() => save({ ipLock, ips: value })}>
            {pending ? <Loader2 className="animate-spin" /> : null} Save
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}

/** Connection summary, postback steps and the postback self-test on the Torox card. */
export function ToroxPanel({ n, onEdit }: { n: NetworkEntry; onEdit: () => void }) {
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null)

  if (!n.configured || !n.setup) {
    return (
      <div className="mt-4 rounded-2xl bg-[#8B6CFF]/[0.1] p-4 ring-1 ring-inset ring-[#8B6CFF]/10">
        <p className="text-[14px] font-semibold text-ink">Connect Torox to pull its offers</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          You need your Publisher ID, and the App ID and App Key of an App Placement. OfferZoro fetches the offers, keeps them in sync every 30 minutes and checks
          every postback&apos;s signature.
        </p>
        <Button size="sm" className="mt-3" onClick={onEdit}>
          <PlugZap /> Connect Torox
        </Button>
      </div>
    )
  }

  const s = n.setup
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-white/[0.03] px-4 py-3 text-[12.5px] text-muted-foreground ring-1 ring-inset ring-ink/[0.05]">
        <span>
          Publisher <b className="font-semibold text-ink">{s.pubId}</b>
        </span>
        <span>
          Placement <b className="font-semibold text-ink">{s.appId}</b>
        </span>
        <span>
          App Key <b className="font-mono font-semibold text-ink">{s.keyHint}</b>
        </span>
        <span>
          {s.countries === "all" ? "All countries" : s.countries.split(",").join(", ")} · {s.platform}
        </span>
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
            In Torox → <b className="font-semibold text-ink">App Placements</b> → this placement, paste the <b className="font-semibold text-ink">Custom</b> postback URL
            below as the postback URL.
          </li>
          <li>
            In the placement&apos;s settings, tick <b className="font-semibold text-ink">Send Negative Postback in case of Reversals?</b> It is off by default; without it,
            reversed conversions stay paid here.
          </li>
          <li>
            Send one from Torox&apos;s <b className="font-semibold text-ink">Postback Tester</b>. It shows up below as a test (answered &quot;1&quot;, nothing paid).
          </li>
        </ol>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          Every postback must carry your token and Torox&apos;s signature (md5 of oid-user_id-App Key). The converted offer (oid) must match the offer the user
          clicked, or it isn&apos;t paid. Negative amounts undo the conversion. Torox gets &quot;1&quot; when it&apos;s handled (duplicates too) and &quot;0&quot; when
          it&apos;s refused, and retries up to 5 times on &quot;0&quot;.
        </p>
        <IpLock ipLock={n.setup.ipLock} ips={n.setup.ips} />
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          {n.lastPostback ? (
            <>
              Last postback <b className="font-semibold text-ink">{new Date(n.lastPostback.at).toLocaleString()}</b> · {n.lastPostback.outcome}
              {n.lastPostback.message ? ` · ${n.lastPostback.message}` : ""}
            </>
          ) : (
            "No postback from Torox yet."
          )}
        </p>
        {check && (
          <p className={cn("mt-2 rounded-xl px-3 py-2 text-[12.5px]", check.ok ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" : "bg-[#FF8A80]/[0.12] text-[#FF8A80]")}>{check.text}</p>
        )}
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            const r = await testToroxPostback()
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
