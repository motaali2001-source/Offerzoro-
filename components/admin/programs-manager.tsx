"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Ban, Loader2, Plus, RefreshCw, Save, Trash2, Trophy, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Panel } from "@/components/shared/ui-kit"
import { revokeReferral, saveLevels, saveReferralSettings, settleReferralsNow, type ProgramsOverview } from "@/app/actions/programs-admin"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const money = (n: number) => formatMoney(n)
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const SWATCH = ["#8A94A8", "#C77B3E", "#9AA5B8", "#D9A21B", "#6F52FF", "#0EA5A0", "#D6336C", "#7C5CFF"]

/* ------------------------------------------------------------------ levels */

export function LevelsEditor({ data }: { data: ProgramsOverview }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(data.levels.enabled)
  const [rows, setRows] = useState(data.levels.levels.map((l) => ({ ...l, min: String(l.min), bonus: String(l.bonus) })))
  const [busy, start] = useTransition()
  const can = data.canManage
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const maxBonus = Math.max(...rows.map((r) => Number(r.bonus) || 0))

  function save() {
    start(async () => {
      const r = await saveLevels({
        enabled,
        levels: rows.map((x) => ({ key: x.key, name: x.name, min: Number(x.min) || 0, bonus: Number(x.bonus) || 0 })),
      })
      if ("error" in r) return void toast.error(r.error)
      toast.success("Levels saved. New conversions use them right away.")
      router.refresh()
    })
  }

  return (
    <Panel
      icon={Trophy}
      title="Levels"
      description="Publishers move up by approved earnings in a month (the best of this month and last month). Each level adds its bonus % to every conversion they earn, paid from your margin and never above what the network paid."
      action={
        <label className="flex items-center gap-2 text-[13px] font-medium text-oz-ink">
          <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!can} aria-label="Levels on" /> {enabled ? "On" : "Off"}
        </label>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-[13.5px]">
          <thead>
            <tr className="text-left text-[12px] font-medium text-oz-muted">
              <th className="pb-2 pr-3">Level</th>
              <th className="pb-2 pr-3">Monthly earnings from</th>
              <th className="pb-2 pr-3">Bonus</th>
              <th className="pb-2 pr-3 text-right">Publishers now</th>
              <th className="pb-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const count = data.perLevel.find((p) => p.key === r.key)?.publishers ?? 0
              return (
                <tr key={r.key + i} className="border-t border-oz-line">
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: SWATCH[Math.min(i, SWATCH.length - 1)] }} />
                      <Input value={r.name} onChange={(e) => update(i, { name: e.target.value })} disabled={!can} className="h-9 w-36" aria-label={`Level ${i + 1} name`} />
                    </div>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-oz-muted">$</span>
                      <Input
                        value={i === 0 ? "0" : r.min}
                        onChange={(e) => update(i, { min: e.target.value.replace(/[^0-9]/g, "") })}
                        disabled={!can || i === 0}
                        inputMode="numeric"
                        className="h-9 w-28"
                        aria-label={`Level ${i + 1} monthly earnings`}
                      />
                    </div>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-oz-muted">+</span>
                      <Input
                        value={r.bonus}
                        onChange={(e) => update(i, { bonus: e.target.value.replace(/[^0-9.]/g, "") })}
                        disabled={!can}
                        inputMode="decimal"
                        className="h-9 w-20"
                        aria-label={`Level ${i + 1} bonus percent`}
                      />
                      <span className="text-oz-muted">%</span>
                    </div>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-oz-ink">{count}</td>
                  <td className="py-2 text-right">
                    {can && i > 0 && rows.length > 2 && (
                      <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="rounded-lg p-2 text-oz-muted hover:bg-oz-bad-soft hover:text-oz-bad" aria-label={`Remove ${r.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {maxBonus > 5 && (
        <p className="mt-3 rounded-xl bg-oz-warn-soft px-3 py-2 text-[12.5px] text-oz-warn">
          A {maxBonus}% bonus takes a big share of a typical 10% margin. The bonus is capped so a conversion never pays more than the network paid.
        </p>
      )}
      {can && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={rows.length >= 8}
            onClick={() => {
              const last = rows[rows.length - 1]
              setRows((x) => [...x, { key: `level-${Date.now().toString(36)}`, name: "New level", min: String((Number(last.min) || 100) * 2), bonus: String((Number(last.bonus) || 0) + 1) }])
            }}
          >
            <Plus /> Add level
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Save levels
          </Button>
        </div>
      )}
    </Panel>
  )
}

export function LevelsStats({ data }: { data: ProgramsOverview }) {
  const total = data.perLevel.reduce((s, l) => s + l.publishers, 0) || 1
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel title="Where publishers are" description="Active publishers by their level right now.">
        <ul className="space-y-2.5">
          {data.perLevel.map((l, i) => (
            <li key={l.key}>
              <div className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2 font-medium text-oz-ink">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: SWATCH[Math.min(i, SWATCH.length - 1)] }} />
                  {l.name} <span className="font-normal text-oz-muted">+{l.bonus}%</span>
                </span>
                <span className="tabular-nums text-oz-muted">{l.publishers}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-oz-soft-2">
                <div className="h-full rounded-full" style={{ width: `${(l.publishers / total) * 100}%`, background: SWATCH[Math.min(i, SWATCH.length - 1)] }} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12.5px] text-oz-muted">
          Level bonuses paid: <b className="font-semibold text-oz-ink">{money(data.bonusThisMonth)}</b> this month, {money(data.bonusLastMonth)} last month.
        </p>
      </Panel>
      <Panel title="Close to the next level" description="A nudge in Support or an announcement can help them get there.">
        {data.closeToNext.length === 0 ? (
          <p className="text-[13px] text-oz-muted">No one is earning toward a next level this month yet.</p>
        ) : (
          <ul className="divide-y divide-oz-line">
            {data.closeToNext.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                <Link href={`/dashboard/affiliates/${p.id}`} className="min-w-0 truncate font-medium text-oz-ink hover:underline">
                  {p.name}
                </Link>
                <span className="shrink-0 text-oz-muted">
                  {p.level} → {p.next}: <b className="font-semibold text-oz-ink">{money(p.toNext)}</b> to go
                </span>
              </li>
            ))}
          </ul>
        )}
        {data.pinned.length > 0 && (
          <p className="mt-3 text-[12.5px] text-oz-muted">
            Pinned by an admin: {data.pinned.map((p) => `${p.name} (${p.level})`).join(", ")}
          </p>
        )}
      </Panel>
    </div>
  )
}

/* --------------------------------------------------------------- referrals */

export function ReferralSettings({ data }: { data: ProgramsOverview }) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(data.referral.enabled)
  const [rate, setRate] = useState(String(data.referral.rate))
  const [months, setMonths] = useState(String(data.referral.months))
  const [busy, start] = useTransition()
  const [settling, setSettling] = useState(false)
  const can = data.canManage

  return (
    <Panel
      icon={UserPlus}
      title="Referral program"
      description="Publishers share offerzoro.com/r/{their ID}. Anyone who signs up within 30 days is their referral, and they earn a share of that publisher's approved earnings, paid by OfferZoro, once each conversion is past the payout hold."
      action={
        <label className="flex items-center gap-2 text-[13px] font-medium text-oz-ink">
          <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!can} aria-label="Referrals on" /> {enabled ? "On" : "Off"}
        </label>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="block text-[12.5px] font-medium text-oz-muted">Referrer earns (% of the referred publisher&apos;s earnings)</span>
          <div className="flex items-center gap-1.5">
            <Input value={rate} onChange={(e) => setRate(e.target.value.replace(/[^0-9.]/g, ""))} disabled={!can} inputMode="decimal" className="w-24" />
            <span className="text-oz-muted">%</span>
          </div>
        </label>
        <label className="space-y-1.5">
          <span className="block text-[12.5px] font-medium text-oz-muted">For how long (months, 0 = no end)</span>
          <Input value={months} onChange={(e) => setMonths(e.target.value.replace(/[^0-9]/g, ""))} disabled={!can} inputMode="numeric" className="w-24" />
        </label>
      </div>
      {can && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await saveReferralSettings({ enabled, rate: Number(rate) || 0, months: Number(months) || 0 })
                if ("error" in r) return void toast.error(r.error)
                toast.success(r.message ?? "Saved")
                router.refresh()
              })
            }
          >
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Save terms
          </Button>
          <Button
            variant="outline"
            disabled={settling}
            onClick={async () => {
              setSettling(true)
              const r = await settleReferralsNow()
              setSettling(false)
              if ("error" in r) return void toast.error(r.error)
              toast.success(r.message ?? "Done")
              router.refresh()
            }}
          >
            {settling ? <Loader2 className="animate-spin" /> : <RefreshCw />} Credit due earnings now
          </Button>
        </div>
      )}
      <p className="mt-3 text-[12.5px] text-oz-muted">Earnings due are also credited every day before payouts run, and whenever a publisher opens their Invite page.</p>
    </Panel>
  )
}

export function ReferralsTable({ data }: { data: ProgramsOverview }) {
  const router = useRouter()
  const [stopping, setStopping] = useState<ProgramsOverview["referrals"][number] | null>(null)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <Panel title="Referrals" description="Who brought whom, at what rate, and what it has paid so far.">
      {data.referrals.length === 0 ? (
        <p className="text-[13px] text-oz-muted">No referrals yet. Publishers find their invite link under Rewards → Invite &amp; earn.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b border-oz-line text-left text-[12px] text-oz-muted">
                <th className="px-5 pb-2 font-medium">Referred publisher</th>
                <th className="pb-2 font-medium">Referred by</th>
                <th className="pb-2 font-medium">Rate</th>
                <th className="pb-2 font-medium">Since</th>
                <th className="pb-2 text-right font-medium">Paid to referrer</th>
                <th className="px-5 pb-2" />
              </tr>
            </thead>
            <tbody>
              {data.referrals.map((r) => (
                <tr key={r.referredId} className="border-b border-oz-line last:border-0">
                  <td className="px-5 py-2.5">
                    <Link href={`/dashboard/affiliates/${r.referredId}`} className="font-medium text-oz-ink hover:underline">
                      {r.referredName}
                    </Link>
                  </td>
                  <td className="py-2.5">
                    <Link href={`/dashboard/affiliates/${r.referrerId}`} className="text-oz-ink hover:underline">
                      {r.referrerName}
                    </Link>
                  </td>
                  <td className="py-2.5 tabular-nums">{r.rate}%</td>
                  <td className="py-2.5 text-oz-muted">
                    {date(r.createdAt)}
                    {r.endsAt ? ` → ${date(r.endsAt)}` : ""}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-oz-ink">{money(r.earned)}</td>
                  <td className="px-5 py-2.5 text-right">
                    {r.status === "active" ? (
                      data.canManage && (
                        <Button size="sm" variant="outline" onClick={() => setStopping(r)}>
                          <Ban /> Stop
                        </Button>
                      )
                    ) : (
                      <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", "bg-oz-soft-2 text-oz-muted")}>Stopped</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!stopping} onOpenChange={(o) => !o && setStopping(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Stop this referral?</DialogTitle>
            <DialogDescription>
              {stopping?.referrerName} stops earning from {stopping?.referredName}. Earnings already credited stay.
            </DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Why? (e.g. Same person on both accounts)" autoFocus />
          <DialogFooter>
            <Button variant="outline" onClick={() => setStopping(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy || reason.trim().length < 3}
              onClick={async () => {
                if (!stopping) return
                setBusy(true)
                const r = await revokeReferral(stopping.referredId, reason)
                setBusy(false)
                if ("error" in r) return void toast.error(r.error)
                toast.success(r.message ?? "Stopped")
                setStopping(null)
                setReason("")
                router.refresh()
              }}
            >
              {busy && <Loader2 className="animate-spin" />} Stop referral
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}
