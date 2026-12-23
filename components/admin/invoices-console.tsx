"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Ban, CheckCircle2, Download, ExternalLink, FilePlus2, FileText, Loader2, MoreHorizontal, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  generateInvoicesAction,
  invoicePickers,
  markInvoicePaidAction,
  previewInvoicesAction,
  resendInvoiceAction,
  voidInvoiceAction,
  type InvoiceRequest,
} from "@/app/actions/invoices-admin"
import type { InvoiceDraft, InvoiceRow } from "@/lib/invoices/core"
import { cn } from "@/lib/utils"

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const field = "h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C12] px-3 text-[13.5px] outline-none focus:border-[#8B6CFF]"

function lastMonths(n: number) {
  const out: { value: string; label: string }[] = []
  const now = new Date()
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    out.push({
      value: d.toISOString().slice(0, 7),
      label: `${d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}${i === 0 ? " (so far)" : ""}`,
    })
  }
  return out
}

/** "Make invoices": pick a month (or dates), everyone or one publisher, all offers or one; preview; create. */
export function GenerateInvoices({ canManage, presetPublisher, presetOffer, autoOpen }: { canManage: boolean; presetPublisher?: number | null; presetOffer?: number | null; autoOpen?: boolean }) {
  const router = useRouter()
  const months = useMemo(() => lastMonths(13), [])
  const [open, setOpen] = useState(Boolean(autoOpen))
  const [req, setReq] = useState<InvoiceRequest>({ month: months[1].value, offerId: presetOffer ?? null, affiliateId: presetPublisher ?? null, note: "", email: true })
  const [pickers, setPickers] = useState<Awaited<ReturnType<typeof invoicePickers>> | null>(null)
  const [drafts, setDrafts] = useState<InvoiceDraft[] | null>(null)
  const [loading, startPreview] = useTransition()
  const [busy, startMake] = useTransition()

  useEffect(() => {
    if (open && !pickers) invoicePickers().then(setPickers).catch(() => toast.error("Couldn't load offers and publishers"))
  }, [open, pickers])

  // Any change in scope needs a fresh preview.
  const update = (patch: Partial<InvoiceRequest>) => {
    setReq((r) => ({ ...r, ...patch }))
    setDrafts(null)
  }

  const preview = () =>
    startPreview(async () => {
      const res = await previewInvoicesAction(req)
      if ("error" in res) return void toast.error(res.error)
      setDrafts(res.drafts)
    })

  const fresh = drafts?.filter((d) => !d.existing) ?? []
  const already = drafts?.filter((d) => d.existing) ?? []
  const total = fresh.reduce((t, d) => t + d.total, 0)

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!canManage} title={canManage ? undefined : "Only Owner and Finance can make invoices"}>
        <FilePlus2 /> Make invoices
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-1.5rem)] overflow-y-auto sm:max-w-[640px]">
          <DialogHeader>
            <DialogTitle>Make invoices</DialogTitle>
            <DialogDescription>Each publisher gets one invoice for their approved earnings in the period. They're notified in their panel and by email.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#CFCDE0]">Period</span>
              <select className={field} value={req.month} onChange={(e) => update({ month: e.target.value })}>
                {months.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
                <option value="custom">Custom dates…</option>
              </select>
            </label>
            {req.month === "custom" ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1.5">
                  <span className="text-[13px] font-medium text-[#CFCDE0]">From</span>
                  <Input type="date" value={req.start ?? ""} onChange={(e) => update({ start: e.target.value })} />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[13px] font-medium text-[#CFCDE0]">To</span>
                  <Input type="date" value={req.end ?? ""} onChange={(e) => update({ end: e.target.value })} />
                </label>
              </div>
            ) : (
              <span className="hidden sm:block" />
            )}
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#CFCDE0]">Publishers</span>
              <select className={field} value={req.affiliateId ?? ""} onChange={(e) => update({ affiliateId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Everyone with earnings</option>
                {pickers?.publishers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · #{p.visibleAffId ?? p.id}
                  </option>
                ))}
                {!pickers && req.affiliateId && <option value={req.affiliateId}>Publisher #{req.affiliateId}</option>}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-[#CFCDE0]">Offers</span>
              <select className={field} value={req.offerId ?? ""} onChange={(e) => update({ offerId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">All offers (with referral earnings)</option>
                {pickers?.offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.id} · {o.name}
                  </option>
                ))}
                {!pickers && req.offerId && <option value={req.offerId}>Offer #{req.offerId}</option>}
              </select>
            </label>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-[13px] font-medium text-[#CFCDE0]">Note on the invoice</span>
              <Textarea rows={2} value={req.note ?? ""} onChange={(e) => setReq((r) => ({ ...r, note: e.target.value }))} placeholder="Optional, e.g. Thanks for a great month!" />
            </label>
            <label className="flex items-center gap-2.5 text-[13.5px] text-[#CFCDE0] sm:col-span-2">
              <Checkbox checked={req.email !== false} onCheckedChange={(v) => setReq((r) => ({ ...r, email: v === true }))} />
              Email each publisher a link to their invoice
            </label>
          </div>

          {drafts && (
            <div className="rounded-xl border border-white/[0.09]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
                <p className="text-[14px] font-semibold text-[#ECEBF5]">
                  {fresh.length ? `${fresh.length} new invoice${fresh.length === 1 ? "" : "s"} · ${money(total)}` : "Nothing new to invoice"}
                </p>
                {already.length > 0 && <p className="text-[12.5px] text-[#8A889C]">{already.length} already invoiced for this period</p>}
              </div>
              {drafts.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13.5px] text-[#A3A1B5]">No approved earnings in this period{req.offerId ? " for this offer" : ""}.</p>
              ) : (
                <ul className="max-h-[280px] divide-y divide-white/[0.08] overflow-y-auto">
                  {drafts.map((d) => (
                    <li key={d.affiliateId} className={cn("flex items-center gap-3 px-4 py-2.5 text-[13.5px]", d.existing && "opacity-55")}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-[#ECEBF5]">{d.publisher}</span>
                        <span className="block text-[12px] text-[#8A889C]">
                          {d.conversions.toLocaleString("en-US")} conversions · {d.lines.length} offer{d.lines.length === 1 ? "" : "s"}
                          {d.referral > 0 ? ` · ${money(d.referral)} referrals` : ""}
                          {d.reversedCount > 0 ? ` · ${d.reversedCount} reversed, not billed` : ""}
                        </span>
                      </span>
                      {d.existing ? (
                        <span className="shrink-0 rounded-full bg-white/[0.04] px-2 py-0.5 text-[11.5px] font-medium text-[#A3A1B5]">{d.existing.number}</span>
                      ) : (
                        <span className="shrink-0 font-semibold tabular-nums text-[#ECEBF5]">{money(d.total)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
            {!drafts ? (
              <Button onClick={preview} disabled={loading || (req.month === "custom" && (!req.start || !req.end))}>
                {loading ? <Loader2 className="animate-spin" /> : <FileText />} Preview
              </Button>
            ) : (
              <Button
                disabled={busy || fresh.length === 0}
                onClick={() =>
                  startMake(async () => {
                    const res = await generateInvoicesAction(req)
                    if ("error" in res) return void toast.error(res.error)
                    toast.success(`Made ${res.created.length} invoice${res.created.length === 1 ? "" : "s"}${req.email !== false ? " and notified the publishers" : ""}`)
                    setDrafts(null)
                    setOpen(false)
                    router.refresh()
                  })
                }
              >
                {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Make {fresh.length || ""} invoice{fresh.length === 1 ? "" : "s"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function csvCell(v: string | number) {
  const s = String(v ?? "")
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function ExportInvoices({ rows }: { rows: InvoiceRow[] }) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!rows.length}
      onClick={() => {
        const head = ["Invoice", "Publisher", "Publisher ID", "Email", "Period start", "Period end", "Offer", "Conversions", "Earnings", "Referral", "Total", "Status", "Paid on", "Reference"]
        const body = rows.map((r) => [r.number, r.publisher, r.visibleAffId ?? r.affiliateId, r.email, r.periodStart, r.periodEnd, r.offerName ?? "All offers", r.conversions, r.earnings.toFixed(2), r.referral.toFixed(2), r.total.toFixed(2), r.status, r.paidAt?.slice(0, 10) ?? "", r.paidReference ?? ""])
        const blob = new Blob([[head, ...body].map((l) => l.map(csvCell).join(",")).join("\n")], { type: "text/csv" })
        const a = document.createElement("a")
        a.href = URL.createObjectURL(blob)
        a.download = `offerzoro-invoices-${new Date().toISOString().slice(0, 10)}.csv`
        a.click()
        URL.revokeObjectURL(a.href)
      }}
    >
      <Download /> CSV
    </Button>
  )
}

/** The menu on each invoice row. */
export function InvoiceActions({ row, canManage }: { row: InvoiceRow; canManage: boolean }) {
  const router = useRouter()
  const [dialog, setDialog] = useState<"paid" | "void" | null>(null)
  const [text, setText] = useState("")
  const [busy, start] = useTransition()
  const run = (fn: () => Promise<{ ok: true } | { error: string }>, done: string) =>
    start(async () => {
      const res = await fn()
      if ("error" in res) return void toast.error(res.error)
      toast.success(done)
      setDialog(null)
      setText("")
      router.refresh()
    })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.number}`}>
            {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem asChild>
            <Link href={`/invoice/${row.id}`} target="_blank">
              <ExternalLink /> Open invoice
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/dashboard/affiliates/${row.affiliateId}`}>
              <FileText /> Publisher
            </Link>
          </DropdownMenuItem>
          {canManage && row.status !== "void" && (
            <DropdownMenuItem onSelect={() => run(() => resendInvoiceAction(row.id), `Emailed ${row.number} to ${row.email}`)}>
              <Send /> {row.emailedAt ? "Email again" : "Email publisher"}
            </DropdownMenuItem>
          )}
          {canManage && row.status === "issued" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setDialog("paid")}>
                <CheckCircle2 /> Mark paid
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog("void")} className="text-[#FF8A80] focus:text-[#FF8A80]">
                <Ban /> Cancel invoice
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={dialog !== null} onOpenChange={(v) => !v && setDialog(null)}>
        <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{dialog === "paid" ? `Mark ${row.number} paid` : `Cancel ${row.number}?`}</DialogTitle>
            <DialogDescription>
              {dialog === "paid"
                ? "Invoices are marked paid automatically when the payout that covers them is paid. Use this if you paid it another way."
                : "The publisher no longer sees it, and you can make a new invoice for the same period. Paid invoices can't be cancelled."}
            </DialogDescription>
          </DialogHeader>
          {dialog === "paid" ? (
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Payment reference (optional)" autoFocus />
          ) : (
            <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Why? e.g. Wrong period" rows={2} autoFocus />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>
              Back
            </Button>
            {dialog === "paid" ? (
              <Button disabled={busy} onClick={() => run(() => markInvoicePaidAction(row.id, text), `${row.number} marked paid`)}>
                {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Mark paid
              </Button>
            ) : (
              <Button variant="destructive" disabled={busy} onClick={() => run(() => voidInvoiceAction(row.id, text), `${row.number} cancelled`)}>
                {busy ? <Loader2 className="animate-spin" /> : <Ban />} Cancel invoice
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

