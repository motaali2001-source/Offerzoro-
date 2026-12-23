"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Ban, Clock, Globe2, Loader2, Network, Plus, Undo2, Unlock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Panel } from "@/components/shared/ui-kit"
import { addTrafficBlock, removeTrafficBlock, type FraudToolsData } from "@/app/actions/reversals-admin"
import { bulkHref } from "@/components/admin/reversals-center"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const int = (v: number) => v.toLocaleString("en-US")
const pct = (v: number) => `${Number(v.toFixed(1))}%`
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

type BlockDraft = { kind: "ip" | "sub" | "offer"; value: string; affiliateId: string; offerId: string; reason: string }

function useBlock() {
  const router = useRouter()
  const [busy, start] = useTransition()
  const block = (d: Partial<BlockDraft> & { kind: BlockDraft["kind"] }, done?: () => void) =>
    start(async () => {
      const r = await addTrafficBlock({ ...d, affiliateId: d.affiliateId ? Number(d.affiliateId) : null, offerId: d.offerId ? Number(d.offerId) : null })
      if ("error" in r) return void toast.error(r.error)
      toast.success("Blocked. New clicks are stopped and new conversions rejected.")
      done?.()
      router.refresh()
    })
  return { busy, block }
}

/* ------------------------------------------------------------------ signals */

export function FraudSignalsView({ data }: { data: FraudToolsData }) {
  const s = data.signals
  const { busy, block } = useBlock()
  const maxN = Math.max(1, ...s.ctit.map((b) => b.conversions))
  const range = { from: s.from, to: s.to }

  return (
    <div className="space-y-5">
      <Panel
        icon={Clock}
        title="Click to conversion time"
        description={`Real people rarely finish an offer in seconds. ${pct(s.fastShare)} of conversions in the last ${s.days} days came within 30 seconds of the click.`}
      >
        <div className="space-y-2">
          {s.ctit.map((b) => (
            <div key={b.key} className="grid grid-cols-[92px_minmax(0,1fr)_150px] items-center gap-3 text-[13px] sm:grid-cols-[110px_minmax(0,1fr)_210px]">
              <span className="text-oz-body">{b.label}</span>
              <span className="relative h-6 overflow-hidden rounded-md bg-oz-soft">
                <span
                  className={cn("absolute inset-y-0 left-0 rounded-md", b.key === "lt10s" || b.key === "lt30s" ? "bg-[#E5484D]" : "bg-[#8A94A8]")}
                  style={{ width: `${(b.conversions / maxN) * 100}%` }}
                />
                <span className="absolute inset-y-0 left-2 flex items-center text-[12px] font-semibold tabular-nums text-oz-ink">{int(b.conversions)}</span>
              </span>
              <span className="flex items-center justify-end gap-2 text-right text-[12.5px]">
                <span className={cn("tabular-nums", b.rate >= 30 ? "font-semibold text-oz-bad" : "text-oz-muted")}>{pct(b.rate)} reversed</span>
                {(b.key === "lt10s" || b.key === "lt30s") && b.conversions > 0 && data.canManage && (
                  <Link href={bulkHref({ ...range, maxSeconds: b.key === "lt10s" ? 10 : 30 })} className="font-semibold text-oz-brand-text hover:underline">
                    Review
                  </Link>
                )}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel icon={Network} title="IPs that convert again and again" description="Same visitor IP, 3+ conversions. Many publishers on one IP is a strong sign of farms or proxies." bodyClassName="px-0 pb-1">
          {s.sharedIps.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13.5px] text-oz-muted">No repeated IPs. Good sign.</p>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead>
                  <tr className="border-b border-oz-line text-left text-[12px] text-oz-muted">
                    <th className="px-5 py-2 font-medium">IP</th>
                    <th className="px-2 py-2 text-right font-medium">Conv.</th>
                    <th className="px-2 py-2 text-right font-medium">Pubs</th>
                    <th className="px-2 py-2 text-right font-medium">Paid</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {s.sharedIps.map((r) => (
                    <tr key={r.ip} className="border-b border-oz-line/70 last:border-0">
                      <td className="px-5 py-2">
                        <span className="font-mono text-[12.5px] text-oz-ink">{r.ip}</span>
                        <span className="block text-[11.5px] text-oz-muted">last {when(r.lastAt)}</span>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {int(r.conversions)}
                        {r.bad > 0 && <span className="block text-[11.5px] text-oz-bad">{int(r.bad)} reversed</span>}
                      </td>
                      <td className={cn("px-2 py-2 text-right tabular-nums", r.publishers > 1 && "font-semibold text-oz-bad")}>{r.publishers}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatMoney(r.amount)}</td>
                      <td className="px-5 py-2">
                        <div className="flex justify-end gap-1">
                          {data.canManage && (
                            <Button asChild size="sm" variant="ghost" className="h-8 px-2 text-[12px]">
                              <Link href={bulkHref({ ...range, ips: [r.ip] })}>
                                <Undo2 /> Reverse
                              </Link>
                            </Button>
                          )}
                          {r.blocked ? (
                            <span className="flex h-8 items-center px-2 text-[12px] font-semibold text-oz-bad">Blocked</span>
                          ) : (
                            data.canManage && (
                              <Button size="sm" variant="ghost" className="h-8 px-2 text-[12px] text-oz-bad" disabled={busy} onClick={() => block({ kind: "ip", value: r.ip, reason: `${r.conversions} conversions from one IP` })}>
                                <Ban /> Block
                              </Button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel icon={Ban} title="Sub IDs that get reversed" description="A publisher's sub ID usually means one traffic source. Block the bad source, keep the rest." bodyClassName="px-0 pb-1">
          {s.riskySubs.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13.5px] text-oz-muted">No sub IDs with reversals.</p>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead>
                  <tr className="border-b border-oz-line text-left text-[12px] text-oz-muted">
                    <th className="px-5 py-2 font-medium">Sub ID</th>
                    <th className="px-2 py-2 text-right font-medium">Conv.</th>
                    <th className="px-2 py-2 text-right font-medium">Rate</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {s.riskySubs.map((r) => (
                    <tr key={`${r.affiliateId}:${r.subId}`} className="border-b border-oz-line/70 last:border-0">
                      <td className="max-w-[220px] px-5 py-2">
                        <span className="block truncate font-mono text-[12.5px] text-oz-ink">{r.subId}</span>
                        <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="block truncate text-[11.5px] text-oz-muted hover:underline">
                          {r.publisher}
                        </Link>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{int(r.conversions)}</td>
                      <td className={cn("px-2 py-2 text-right font-semibold tabular-nums", r.rate >= 30 ? "text-oz-bad" : r.rate >= 15 ? "text-oz-warn" : "text-oz-ink")}>{pct(r.rate)}</td>
                      <td className="px-5 py-2">
                        <div className="flex justify-end gap-1">
                          {data.canManage && (
                            <Button asChild size="sm" variant="ghost" className="h-8 px-2 text-[12px]">
                              <Link href={bulkHref({ ...range, affiliateIds: [r.affiliateId], subIds: [r.subId] })}>
                                <Undo2 /> Reverse
                              </Link>
                            </Button>
                          )}
                          {r.blocked ? (
                            <span className="flex h-8 items-center px-2 text-[12px] font-semibold text-oz-bad">Blocked</span>
                          ) : (
                            data.canManage && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-[12px] text-oz-bad"
                                disabled={busy}
                                onClick={() => block({ kind: "sub", value: r.subId, affiliateId: String(r.affiliateId), reason: `${pct(r.rate)} reversed` })}
                              >
                                <Ban /> Block
                              </Button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <Panel icon={Globe2} title="Countries with the most reversals" description={`Last ${s.days} days, by money lost.`} bodyClassName="px-0 pb-1">
        {s.countries.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13.5px] text-oz-muted">No reversals by country.</p>
        ) : (
          <div className="grid gap-x-8 px-5 sm:grid-cols-2">
            {s.countries.map((c) => (
              <div key={c.country} className="flex items-center gap-3 border-b border-oz-line/70 py-2.5 text-[13px]">
                <span className="w-16 font-semibold text-oz-ink">{c.country === "??" ? "Unknown" : c.country}</span>
                <span className="flex-1 text-oz-muted">
                  {int(c.bad)} of {int(c.conversions)} · <span className={cn("font-semibold", c.rate >= 30 ? "text-oz-bad" : "text-oz-body")}>{pct(c.rate)}</span>
                </span>
                <span className="font-semibold tabular-nums text-oz-ink">{formatMoney(c.lost)}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}

/* ------------------------------------------------------------------ blocks */

export function BlocksPanel({ data }: { data: FraudToolsData }) {
  const router = useRouter()
  const { busy, block } = useBlock()
  const [removing, startRemove] = useTransition()
  const [open, setOpen] = useState(false)
  const [d, setD] = useState<BlockDraft>({ kind: "ip", value: "", affiliateId: "", offerId: "", reason: "" })
  const label = (k: string) => (k === "ip" ? "IP" : k === "sub" ? "Sub ID" : "Offer")

  return (
    <Panel
      icon={Ban}
      title="Blocked traffic"
      description="Blocked traffic can't click (the visitor sees 'offer unavailable'), and conversions that still arrive for older clicks are rejected with the reason."
      bodyClassName="px-0 pb-1"
      action={
        data.canManage && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus /> Block traffic
          </Button>
        )
      }
    >
      {data.blocks.length === 0 ? (
        <p className="px-5 py-10 text-center text-[13.5px] text-oz-muted">Nothing blocked yet. Block from Signals, or add one here.</p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13.5px]">
            <thead>
              <tr className="border-b border-oz-line text-left text-[12px] text-oz-muted">
                <th className="px-5 py-2.5 font-medium">Blocked</th>
                <th className="px-3 py-2.5 font-medium">Applies to</th>
                <th className="px-3 py-2.5 font-medium">Reason</th>
                <th className="px-3 py-2.5 text-right font-medium">Stopped</th>
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {data.blocks.map((b) => (
                <tr key={b.id} className="border-b border-oz-line/70 last:border-0">
                  <td className="px-5 py-2.5">
                    <span className="mr-2 rounded-md bg-oz-bad-soft px-1.5 py-0.5 text-[11px] font-semibold text-oz-bad">{label(b.kind)}</span>
                    <span className={cn("text-oz-ink", b.kind !== "offer" && "font-mono text-[12.5px]")}>{b.kind === "offer" ? b.offerName ?? `#${b.offerId}` : b.value}</span>
                  </td>
                  <td className="px-3 py-2.5 text-oz-body">{b.affiliateId ? (b.affiliateName ?? `Publisher #${b.affiliateId}`) : "Every publisher"}</td>
                  <td className="max-w-[240px] truncate px-3 py-2.5 text-oz-muted">
                    {b.reason ?? "–"}
                    <span className="block text-[11.5px]">
                      {b.by ?? "—"} · {when(b.at)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-oz-body">
                    {int(b.hits)}
                    {b.lastHitAt && <span className="block text-[11.5px] text-oz-muted">last {when(b.lastHitAt)}</span>}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    {data.canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8"
                        disabled={removing}
                        onClick={() =>
                          startRemove(async () => {
                            const r = await removeTrafficBlock(b.id)
                            if ("error" in r) return void toast.error(r.error)
                            toast.success("Unblocked")
                            router.refresh()
                          })
                        }
                      >
                        <Unlock /> Unblock
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Block traffic</DialogTitle>
            <DialogDescription>Takes effect within a minute, for new clicks and for conversions still on their way.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-1 rounded-full bg-oz-soft-2 p-1">
              {(["ip", "sub", "offer"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setD({ ...d, kind: k })}
                  className={cn("flex-1 rounded-full py-1.5 text-[13px] font-semibold", d.kind === k ? "bg-[#0C0C12] text-oz-ink shadow-sm" : "text-oz-muted")}
                >
                  {k === "ip" ? "An IP" : k === "sub" ? "A sub ID" : "Publisher on an offer"}
                </button>
              ))}
            </div>
            {d.kind !== "offer" && (
              <Input
                value={d.value}
                onChange={(e) => setD({ ...d, value: e.target.value })}
                placeholder={d.kind === "ip" ? "203.0.113.7" : "Sub ID exactly as sent"}
                className={cn("h-10", d.kind === "ip" && "font-mono")}
                aria-label={d.kind === "ip" ? "IP address" : "Sub ID"}
              />
            )}
            <select
              value={d.affiliateId}
              onChange={(e) => setD({ ...d, affiliateId: e.target.value })}
              className="h-10 w-full rounded-lg border border-oz-field bg-oz-surface px-3 text-[13.5px] text-oz-ink"
              aria-label="Publisher"
            >
              <option value="">{d.kind === "ip" ? "Every publisher" : "Choose the publisher"}</option>
              {data.pickers.publishers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · #{p.id}
                </option>
              ))}
            </select>
            {d.kind === "offer" && (
              <select
                value={d.offerId}
                onChange={(e) => setD({ ...d, offerId: e.target.value })}
                className="h-10 w-full rounded-lg border border-oz-field bg-oz-surface px-3 text-[13.5px] text-oz-ink"
                aria-label="Offer"
              >
                <option value="">Choose the offer</option>
                {data.pickers.offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} · #{o.id}
                  </option>
                ))}
              </select>
            )}
            <Input value={d.reason} onChange={(e) => setD({ ...d, reason: e.target.value })} placeholder="Reason (optional, shown on rejected conversions)" className="h-10" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() =>
                block(d, () => {
                  setOpen(false)
                  setD({ kind: "ip", value: "", affiliateId: "", offerId: "", reason: "" })
                })
              }
            >
              {busy && <Loader2 className="animate-spin" />} <Ban /> Block
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}

export function BlockQuickButton({ kind, value, affiliateId, reason, label = "Block" }: { kind: "ip" | "sub"; value: string; affiliateId?: number; reason?: string; label?: string }) {
  const { busy, block } = useBlock()
  return (
    <Button size="sm" variant="ghost" className="h-8 px-2 text-[12px] text-oz-bad" disabled={busy} onClick={() => block({ kind, value, affiliateId: affiliateId ? String(affiliateId) : "", reason })}>
      <Ban /> {label}
    </Button>
  )
}

