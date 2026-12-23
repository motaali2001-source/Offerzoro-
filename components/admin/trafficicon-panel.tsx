"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, ChevronDown, KeyRound, Loader2, Lock, PlugZap, ShieldCheck, Unplug, XCircle, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  disconnectTrafficIconApi,
  saveTrafficIconApi,
  saveTrafficIconPostbackOptions,
  testTrafficIconApi,
  testTrafficIconPostback,
  type NetworkEntry,
} from "@/app/actions/network-hub"
import { AddTrafficIconOffer } from "@/components/admin/trafficicon-offer-dialog"
import { cn } from "@/lib/utils"

type TI = NonNullable<NetworkEntry["trafficIcon"]>

/** Optional: sync offers with an Affise API key instead of adding them by hand. */
function ApiConnect({ api }: { api: TI["api"] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ apiUrl: api?.apiUrl ?? "", apiKey: "", countries: api && api.countries !== "all" ? api.countries : "" })
  const [result, setResult] = useState<{ ok: boolean; text: string; sample?: string[] } | null>(null)
  const [busy, setBusy] = useState<"test" | "save" | "remove" | null>(null)
  const [, start] = useTransition()
  const set = (p: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...p }))
    setResult(null)
  }
  const input = { ...form, countries: form.countries.trim() || "all" }

  return (
    <div className="rounded-2xl ring-1 ring-inset ring-ink/[0.06]">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-4 py-3 text-left">
        <KeyRound className="h-4 w-4 text-muted-foreground" />
        <span className="flex-1 text-[13.5px] font-semibold text-ink">
          {api ? `API connected · ${new URL(api.apiUrl).host} · key ${api.keyHint}` : "Got an API key later? Sync offers automatically"}
        </span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-ink/[0.06] px-4 pb-4 pt-3">
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            Traffic Icon runs on Affise. With your affiliate API key, OfferZoro pulls every live offer each day. Offers you added by hand stay as they are.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input value={form.apiUrl} onChange={(e) => set({ apiUrl: e.target.value.trim() })} placeholder="https://api-….affise.com" aria-label="API address" />
            <Input
              type="password"
              value={form.apiKey}
              onChange={(e) => set({ apiKey: e.target.value.trim() })}
              placeholder={api ? `Saved (${api.keyHint}), leave blank to keep` : "Affiliate API key"}
              autoComplete="off"
              aria-label="API key"
            />
            <Input value={form.countries} onChange={(e) => set({ countries: e.target.value.toUpperCase() })} placeholder="Countries (blank = all)" aria-label="Countries" className="sm:col-span-2" />
          </div>
          {result && (
            <div className={cn("flex gap-2 rounded-xl p-3 text-[12.5px] ring-1 ring-inset", result.ok ? "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30" : "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30")}>
              {result.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <div className="min-w-0">
                <p className="font-medium">{result.text}</p>
                {result.sample?.map((s) => (
                  <p key={s} className="truncate text-[#4BE3B0]">
                    · {s}
                  </p>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy !== null || !form.apiUrl || (!form.apiKey && !api)}
              onClick={async () => {
                setBusy("test")
                const r = await testTrafficIconApi(input)
                setBusy(null)
                setResult(r.ok ? { ok: true, text: `${r.total} offers ready${r.skipped ? ` (${r.skipped} skipped)` : ""}.`, sample: r.sample } : { ok: false, text: r.message })
              }}
            >
              {busy === "test" ? <Loader2 className="animate-spin" /> : <Zap />} Test
            </Button>
            <Button
              size="sm"
              disabled={busy !== null || !form.apiUrl || (!form.apiKey && !api)}
              onClick={async () => {
                setBusy("save")
                const r = await saveTrafficIconApi(input)
                setBusy(null)
                if (!r.ok) return setResult({ ok: false, text: r.message })
                toast.success(r.message)
                start(() => router.refresh())
              }}
            >
              {busy === "save" ? <Loader2 className="animate-spin" /> : <PlugZap />} {api ? "Save and sync" : "Connect and sync"}
            </Button>
            {api && (
              <Button
                size="sm"
                variant="ghost"
                className="text-[#FF8A80] hover:bg-[#FF8A80]/[0.12] hover:text-[#FF8A80]"
                disabled={busy !== null}
                onClick={async () => {
                  if (!window.confirm("Remove the API key? Synced offers leave the walls; offers you added by hand stay live.")) return
                  setBusy("remove")
                  const r = await disconnectTrafficIconApi()
                  setBusy(null)
                  toast.success(r.message)
                  start(() => router.refresh())
                }}
              >
                {busy === "remove" ? <Loader2 className="animate-spin" /> : <Unplug />} Remove key
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function PostbackOptions({ t }: { t: TI }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState(false)
  const [ips, setIps] = useState(t.ips.split(",").filter(Boolean).join(", "))
  const save = (patch: { waitForApproval?: boolean; ipLock?: boolean; ips?: string }) =>
    start(async () => {
      const r = await saveTrafficIconPostbackOptions(patch)
      if (!r.ok) return void toast.error(r.message)
      toast.success(r.message)
      setEditing(false)
      router.refresh()
    })
  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-start gap-3 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-ink/[0.05]">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink">Credit only approved conversions</p>
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            {t.waitForApproval
              ? "On: publishers are credited when Traffic Icon approves (status 1 or 5). Pending ones are logged and wait."
              : "Off: pending conversions are credited straight away; a later decline takes the money back."}
          </p>
        </div>
        <Switch checked={t.waitForApproval} disabled={pending} onCheckedChange={(v) => save({ waitForApproval: v })} aria-label="Credit only approved conversions" />
      </div>
      <div className="rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-ink/[0.05]">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">Only accept postbacks from Traffic Icon&apos;s IPs</p>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              {t.ipLock ? "On" : "Off"} · {t.ips ? t.ips.split(",").join(", ") : "no IPs added yet (ask your Traffic Icon manager)"}{" "}
              {!editing && (
                <button type="button" className="font-semibold text-[#B9A9FF] hover:underline" onClick={() => setEditing(true)}>
                  {t.ips ? "Change" : "Add IPs"}
                </button>
              )}
            </p>
          </div>
          <Switch checked={t.ipLock} disabled={pending || !t.ips} onCheckedChange={(v) => save({ ipLock: v })} aria-label="Only accept postbacks from Traffic Icon's IPs" />
        </div>
        {editing && (
          <div className="mt-2 flex gap-2 pl-7">
            <Input value={ips} onChange={(e) => setIps(e.target.value)} placeholder="e.g. 52.1.2.3, 52.1.2.4" className="h-9 font-mono text-[12.5px]" aria-label="Traffic Icon postback IPs" />
            <Button size="sm" disabled={pending} onClick={() => save({ ips })}>
              {pending ? <Loader2 className="animate-spin" /> : null} Save
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Traffic Icon on the Networks page: hand-added offers, postback setup, optional API. */
export function TrafficIconPanel({ n, postback }: { n: NetworkEntry; postback?: React.ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<{ ok: boolean; text: string } | null>(null)
  const router = useRouter()
  const t = n.trafficIcon
  if (!t) return null

  return (
    <div className="mt-4 space-y-3">
      {n.offersTotal === 0 ? (
        <div className="rounded-2xl bg-[#8B6CFF]/[0.1] p-4 ring-1 ring-inset ring-[#8B6CFF]/10">
          <p className="text-[14px] font-semibold text-ink">Add your Traffic Icon offers</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
            No API key needed: paste each offer&apos;s tracking link from Traffic Icon with its payout. It goes live for publishers right away, and conversions come back
            through the postback below.
          </p>
          <div className="mt-3">
            <AddTrafficIconOffer size="sm" label="Add offer" onSaved={() => router.refresh()} />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white/[0.03] px-4 py-3 text-[12.5px] text-muted-foreground ring-1 ring-inset ring-ink/[0.05]">
          <span>
            <b className="font-semibold text-ink">{t.manualOffers}</b> added by hand
          </span>
          <span>{t.api ? "API syncing on" : "No API key"}</span>
          <Link href="/dashboard/offers" className="font-semibold text-[#B9A9FF] hover:underline">
            See offers
          </Link>
          <span className="ml-auto">
            <AddTrafficIconOffer size="sm" label="Add offer" onSaved={() => router.refresh()} />
          </span>
        </div>
      )}

      <div className="rounded-2xl p-4 ring-1 ring-inset ring-ink/[0.06]">
        <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <ShieldCheck className="h-4 w-4 text-[#4BE3B0]" /> Postback
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[12.5px] leading-relaxed text-muted-foreground marker:font-semibold marker:text-ink">
          <li>
            In Traffic Icon, open <b className="font-semibold text-ink">Profile → Postbacks</b> (or an offer → <b className="font-semibold text-ink">Your postbacks</b>) and add a{" "}
            <b className="font-semibold text-ink">global</b> postback with the URL below.
          </li>
          <li>
            Set its status to <b className="font-semibold text-ink">All</b> (or add one for Approved and one for Declined), so approvals and reversals both reach OfferZoro.
          </li>
          <li>Nothing to change on the tracking links: OfferZoro puts its click ID in sub1, and Traffic Icon sends it back as {"{sub1}"}.</li>
        </ol>
        {postback && <div className="mt-3">{postback}</div>}
        <PostbackOptions t={t} />
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          {n.lastPostback ? (
            <>
              Last postback <b className="font-semibold text-ink">{new Date(n.lastPostback.at).toLocaleString()}</b> · {n.lastPostback.outcome}
              {n.lastPostback.message ? ` · ${n.lastPostback.message}` : ""}
            </>
          ) : (
            "No postback from Traffic Icon yet."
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
            const r = await testTrafficIconPostback()
            setBusy(false)
            setCheck({ ok: r.ok, text: r.message })
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Zap />} Check postback
        </Button>
      </div>

      <ApiConnect api={t.api} />
    </div>
  )
}
