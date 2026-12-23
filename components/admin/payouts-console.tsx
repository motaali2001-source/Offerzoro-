"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AlertTriangle, Ban, CheckCircle2, Copy, Download, Loader2, PauseCircle, PlayCircle, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { markPayoutsPaid, noteExport, rejectPayoutAction, runPayoutsNow, setPayoutHoldAction, type PayoutsBoard, type QueueRow } from "@/app/actions/payouts-admin"
import { formatRunDate, METHOD_INFO, METHODS, type MethodKey } from "@/lib/payouts/config"
import { cn } from "@/lib/utils"

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })

const METHOD_TONE: Record<MethodKey, string> = {
  paypal: "bg-[#6CCBFF]/[0.12] text-[#8FB4FF]",
  upi: "bg-[#FFB37A]/[0.12] text-[#FFB37A]",
  bank: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]",
  usdt: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]",
}

export function MethodBadge({ method, label }: { method: MethodKey | null; label: string }) {
  return <span className={cn("inline-flex items-center rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold", method ? METHOD_TONE[method] : "bg-white/[0.04] text-[#A3A1B5]")}>{label}</span>
}

function csvCell(v: string | number) {
  const s = String(v ?? "")
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** A file in the format each payment rail expects (net amounts, after fees). */
function exportCsv(method: MethodKey, list: QueueRow[]) {
  const header: Record<MethodKey, string[]> = {
    paypal: ["Email", "Amount", "Currency", "Reference ID", "Note"],
    upi: ["UPI details", "Amount", "Currency", "Reference ID", "Publisher"],
    bank: ["Bank details", "Amount", "Currency", "Reference ID", "Publisher"],
    usdt: ["Network and address", "Amount (USDT)", "Currency", "Reference ID", "Publisher"],
  }
  const lines = [header[method].join(",")]
  for (const r of list) {
    const ref = `OZ-${r.id}`
    lines.push(
      method === "paypal"
        ? [r.details, r.net.toFixed(2), "USD", ref, "OfferZoro payout"].map(csvCell).join(",")
        : [r.details, r.net.toFixed(2), method === "usdt" ? "USDT" : "USD", ref, r.publisher].map(csvCell).join(","),
    )
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = `offerzoro-${method}-payouts-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
  noteExport(METHOD_INFO[method].label, list.length).catch(() => null)
}

function CopyText({ text }: { text: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => null)
        toast.success("Copied")
      }}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8A889C] hover:bg-white/[0.04] hover:text-[#ECEBF5]"
      aria-label="Copy payment details"
    >
      <Copy className="h-3.5 w-3.5" />
    </button>
  )
}

function MarkPaidDialog({ rows, onClose }: { rows: QueueRow[]; onClose: () => void }) {
  const router = useRouter()
  const [ref, setRef] = useState("")
  const [busy, start] = useTransition()
  const total = rows.reduce((t, r) => t + r.net, 0)
  const method = rows[0]?.method
  const hint = method === "paypal" ? "PayPal transaction or batch ID" : method === "upi" || method === "bank" ? "UTR / bank reference" : method === "usdt" ? "Transaction hash" : "Reference"
  return (
    <Dialog open={rows.length > 0} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Mark {rows.length === 1 ? "payout" : `${rows.length} payouts`} as paid</DialogTitle>
          <DialogDescription>
            {rows.length === 1 ? `${rows[0].publisher} gets ${money(rows[0].net)}.` : `${money(total)} in total.`} Publishers get an email with the reference.
          </DialogDescription>
        </DialogHeader>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-[#CFCDE0]">{hint}</span>
          <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Optional, but helps with support questions" autoFocus />
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              start(async () => {
                const res = await markPayoutsPaid(
                  rows.map((r) => r.id),
                  ref,
                )
                if ("error" in res) return void toast.error(res.error)
                toast.success(`Marked ${res.count} paid · ${money(res.total)}`)
                onClose()
                router.refresh()
              })
            }
          >
            {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Mark paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RejectDialog({ row, onClose }: { row: QueueRow | null; onClose: () => void }) {
  const router = useRouter()
  const [reason, setReason] = useState("")
  const [busy, start] = useTransition()
  return (
    <Dialog open={Boolean(row)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Reject this payout?</DialogTitle>
          <DialogDescription>{row ? `${money(row.amount)} goes back to ${row.publisher}'s balance. They'll get an email with your reason.` : ""}</DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. PayPal account can't receive payments" rows={3} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Keep it
          </Button>
          <Button
            variant="destructive"
            disabled={busy || !reason.trim()}
            onClick={() =>
              start(async () => {
                const res = await rejectPayoutAction(row!.id, reason)
                if ("error" in res) return void toast.error(res.error)
                toast.success("Payout rejected; money is back in their balance")
                setReason("")
                onClose()
                router.refresh()
              })
            }
          >
            {busy ? <Loader2 className="animate-spin" /> : <Ban />} Reject payout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type Preview = {
  eligible: { affiliateId: number; name: string; methodLabel: string; method: MethodKey | null; destination: string; amount: number; fee: number; net: number }[]
  skipped: { affiliateId: number; name: string; amount: number; reason: string | null }[]
  count: number
  total: number
  net: number
}

export function RunDialog({ open, onOpenChange, canManage, nextRun }: { open: boolean; onOpenChange: (v: boolean) => void; canManage: boolean; nextRun: string }) {
  const router = useRouter()
  const [data, setData] = useState<Preview | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, start] = useTransition()

  useEffect(() => {
    if (!open) return
    setLoading(true)
    fetch("/api/admin/payouts/preview")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] max-w-[calc(100%-1.5rem)] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Payout run preview</DialogTitle>
          <DialogDescription>
            Who gets paid if payouts are created now. The schedule creates them automatically on {formatRunDate(nextRun)}.
          </DialogDescription>
        </DialogHeader>
        {loading || !data ? (
          <div className="flex items-center justify-center py-14 text-[#A3A1B5]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Working it out…
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                ["Publishers", String(data.count)],
                ["Total", money(data.total)],
                ["After fees", money(data.net)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[0.03] px-3 py-2.5">
                  <p className="text-[12px] text-[#A3A1B5]">{k}</p>
                  <p className="text-[17px] font-semibold tabular-nums text-[#ECEBF5]">{v}</p>
                </div>
              ))}
            </div>
            {data.eligible.length > 0 ? (
              <ul className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.08]">
                {data.eligible.map((c) => (
                  <li key={c.affiliateId} className="flex items-center gap-3 px-3.5 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-[#ECEBF5]">{c.name}</span>
                      <span className="block truncate text-[12px] text-[#8A889C]">{c.destination}</span>
                    </span>
                    <MethodBadge method={c.method} label={c.methodLabel} />
                    <span className="w-20 text-right text-[13.5px] font-semibold tabular-nums">{money(c.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-white/[0.03] px-4 py-5 text-center text-[13.5px] text-[#A3A1B5]">Nobody is ready to be paid right now.</p>
            )}
            {data.skipped.length > 0 && (
              <details className="rounded-xl border border-white/[0.08] px-3.5 py-2.5">
                <summary className="cursor-pointer text-[13px] font-medium text-[#CFCDE0]">Skipped ({data.skipped.length}) and why</summary>
                <ul className="mt-2 space-y-1.5">
                  {data.skipped.map((c) => (
                    <li key={c.affiliateId} className="flex items-center gap-2 text-[12.5px]">
                      <span className="min-w-0 flex-1 truncate text-[#ECEBF5]">{c.name}</span>
                      <span className="shrink-0 text-[#A3A1B5]">{c.reason}</span>
                      <span className="w-16 shrink-0 text-right tabular-nums text-[#8A889C]">{money(c.amount)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canManage && (
            <Button
              disabled={busy || loading || !data || data.count === 0}
              onClick={() =>
                start(async () => {
                  const res = await runPayoutsNow()
                  if ("error" in res) return void toast.error(res.error)
                  toast.success(`Created ${res.count} payout${res.count === 1 ? "" : "s"} · ${money(res.total)}`)
                  onOpenChange(false)
                  router.refresh()
                })
              }
            >
              {busy ? <Loader2 className="animate-spin" /> : <PlayCircle />} Create {data?.count ?? ""} payouts now
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PayoutQueue({ board }: { board: PayoutsBoard }) {
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [paying, setPaying] = useState<QueueRow[]>([])
  const [rejecting, setRejecting] = useState<QueueRow | null>(null)
  const groups = useMemo(() => {
    const by = new Map<string, QueueRow[]>()
    for (const r of board.queue) by.set(r.method ?? "other", [...(by.get(r.method ?? "other") ?? []), r])
    return [...METHODS, "other" as const].filter((m) => by.has(m)).map((m) => ({ method: m, rows: by.get(m)! }))
  }, [board.queue])

  if (board.queue.length === 0) {
    return (
      <Panel>
        <EmptyState
          icon={Wallet}
          title="Nothing to pay right now"
          description={`New payouts are created on ${formatRunDate(board.nextRun)} for everyone above the minimum. You can also preview and create them now.`}
        />
      </Panel>
    )
  }

  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div className="space-y-5">
      {groups.map(({ method, rows }) => {
        const m = method === "other" ? null : (method as MethodKey)
        const picked = rows.filter((r) => selected.has(r.id))
        const total = rows.reduce((t, r) => t + r.net, 0)
        return (
          <Panel
            key={method}
            title={
              <span className="flex items-center gap-2">
                <MethodBadge method={m} label={m ? METHOD_INFO[m].label : "Other"} />
                <span>
                  {rows.length} to pay · {money(total)}
                </span>
              </span>
            }
            action={
              board.canManage && (
                <>
                  {m && (
                    <Button variant="outline" size="sm" onClick={() => exportCsv(m, rows)}>
                      <Download /> CSV
                    </Button>
                  )}
                  <Button size="sm" disabled={picked.length === 0} onClick={() => setPaying(picked)}>
                    <CheckCircle2 /> Mark {picked.length || ""} paid
                  </Button>
                </>
              )
            }
            bodyClassName="px-0 pb-1"
          >
            <div className="border-t border-white/[0.08]">
              {board.canManage && (
                <label className="flex items-center gap-2 px-5 py-2 text-[12.5px] text-[#A3A1B5]">
                  <Checkbox
                    checked={picked.length === rows.length}
                    onCheckedChange={(v) =>
                      setSelected((s) => {
                        const n = new Set(s)
                        for (const r of rows) {
                          if (v) n.add(r.id)
                          else n.delete(r.id)
                        }
                        return n
                      })
                    }
                  />
                  Select all
                </label>
              )}
              <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {rows.map((r) => (
                  <li key={r.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3", selected.has(r.id) && "bg-[#8B6CFF]/[0.08]")}>
                    {board.canManage && <Checkbox checked={selected.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Select payout ${r.id}`} />}
                    <span className="min-w-0 flex-1 basis-56">
                      <Link href={`/dashboard/affiliates/${r.affiliateId}`} className="block truncate text-[14px] font-semibold text-[#ECEBF5] hover:text-[#B9A9FF]">
                        {r.publisher}
                      </Link>
                      <span className="flex min-w-0 items-center gap-1 text-[12.5px] text-[#A3A1B5]">
                        <span className="truncate font-mono">{r.details || r.destination}</span>
                        {r.details && <CopyText text={r.details} />}
                      </span>
                      {r.note?.startsWith("Withdraw now") && (
                        <span className="mt-1 mr-1 inline-flex items-center gap-1 rounded-md bg-[#8B6CFF]/[0.12] px-1.5 py-0.5 text-[11.5px] font-medium text-[#B9A9FF]">
                          Withdraw now: asked for early{r.note.includes("early fee") ? `, ${r.note.slice(r.note.indexOf("early fee"))}` : ""}
                        </span>
                      )}
                      {r.detailsChanged && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#FFC857]/[0.12] px-1.5 py-0.5 text-[11.5px] font-medium text-[#FFC857]">
                          <AlertTriangle className="h-3 w-3" /> Payout details changed after this was created
                        </span>
                      )}
                    </span>
                    <span className="text-right">
                      <span className="block text-[14.5px] font-semibold tabular-nums text-[#ECEBF5]">{money(r.net)}</span>
                      <span className="block text-[11.5px] text-[#8A889C]">
                        {r.fee > 0 ? `${money(r.amount)} − ${money(r.fee)} fee` : "No fee"} · {day(r.createdAt)}
                      </span>
                    </span>
                    {board.canManage && (
                      <span className="flex gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setPaying([r])}>
                          Paid
                        </Button>
                        <Button size="sm" variant="ghost" className="text-[#FF8A80] hover:bg-[#FF8A80]/[0.12] hover:text-[#FF8A80]" onClick={() => setRejecting(r)}>
                          Reject
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </Panel>
        )
      })}
      <MarkPaidDialog
        rows={paying}
        onClose={() => {
          setPaying([])
          setSelected(new Set())
        }}
      />
      <RejectDialog row={rejecting} onClose={() => setRejecting(null)} />
    </div>
  )
}

export function HoldsPanel({ board, canHold }: { board: PayoutsBoard; canHold: boolean }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  return (
    <Panel
      icon={PauseCircle}
      title={`Payouts on hold (${board.holds.length})`}
      description="These publishers are skipped by every payout run until released. Put someone on hold from their publisher page."
      bodyClassName="px-0 pb-1"
    >
      {board.holds.length === 0 ? (
        <p className="mx-5 mb-4 rounded-xl bg-white/[0.03] px-4 py-4 text-center text-[13px] text-[#A3A1B5]">No one is on hold.</p>
      ) : (
        <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
          {board.holds.map((h) => (
            <li key={h.affiliateId} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className="min-w-0 flex-1">
                <Link href={`/dashboard/affiliates/${h.affiliateId}`} className="block truncate text-[14px] font-semibold text-[#ECEBF5] hover:text-[#B9A9FF]">
                  {h.name}
                </Link>
                <span className="block truncate text-[12.5px] text-[#A3A1B5]">
                  {h.reason || "No reason given"}
                  {h.since ? ` · since ${day(h.since)}` : ""}
                </span>
              </span>
              <span className="text-[13.5px] font-semibold tabular-nums">{money(h.balance)}</span>
              {canHold && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    start(async () => {
                      const res = await setPayoutHoldAction(h.affiliateId, false, "")
                      if ("error" in res) return void toast.error(res.error)
                      toast.success(`${h.name} will be paid again`)
                      router.refresh()
                    })
                  }
                >
                  Release
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function RunsPanel({ board }: { board: PayoutsBoard }) {
  return (
    <Panel title="Recent payout runs" bodyClassName="px-0 pb-1">
      {board.runs.length === 0 ? (
        <p className="mx-5 mb-4 rounded-xl bg-white/[0.03] px-4 py-4 text-center text-[13px] text-[#A3A1B5]">No runs yet. The first one happens on {formatRunDate(board.nextRun)}.</p>
      ) : (
        <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
          {board.runs.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-2.5 text-[13.5px]">
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-[#ECEBF5]">{formatRunDate(r.date)}</span>
                <span className="block text-[12px] text-[#8A889C]">{r.kind === "scheduled" ? "On schedule" : `Started by ${r.by ?? "an admin"}`}</span>
              </span>
              <span className="text-[12.5px] text-[#A3A1B5]">{r.count} payout{r.count === 1 ? "" : "s"}</span>
              <span className="w-24 text-right font-semibold tabular-nums">{money(r.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function RunButtons({ board, autoOpen }: { board: PayoutsBoard; autoOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(autoOpen))
  return (
    <>
      <Button variant={board.canManage ? "default" : "outline"} onClick={() => setOpen(true)}>
        <PlayCircle /> {board.canManage ? "Preview & run" : "Preview next run"}
      </Button>
      <RunDialog open={open} onOpenChange={setOpen} canManage={board.canManage} nextRun={board.nextRun} />
    </>
  )
}

/** Download the filtered payout history as CSV. */
export function ExportHistory({ rows }: { rows: import("@/app/actions/payouts-admin").HistoryRow[] }) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!rows.length}
      onClick={() => {
        const head = ["Payout", "Publisher", "Email", "Method", "Sent to", "Amount", "Fee", "Net", "Status", "Reference / reason", "Created", "Settled", "Paid by", "Invoices"]
        const body = rows.map((r) => [
          r.id,
          r.publisher,
          r.email,
          r.method,
          r.destination,
          r.amount.toFixed(2),
          r.fee.toFixed(2),
          (r.amount - r.fee).toFixed(2),
          r.status === "completed" ? "paid" : r.status,
          (r.status === "completed" ? r.reference : r.reason) ?? "",
          r.createdAt.slice(0, 10),
          r.processedAt?.slice(0, 10) ?? "",
          r.paidBy ?? "",
          r.invoices.join(" "),
        ])
        const blob = new Blob([[head, ...body].map((l) => l.map((c) => csvCell(c)).join(",")).join("\n")], { type: "text/csv" })
        const a = document.createElement("a")
        a.href = URL.createObjectURL(blob)
        a.download = `offerzoro-payout-history-${new Date().toISOString().slice(0, 10)}.csv`
        a.click()
        URL.revokeObjectURL(a.href)
      }}
    >
      <Download /> CSV
    </Button>
  )
}
