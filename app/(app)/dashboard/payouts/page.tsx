"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowUpRight, Check, Clock3, Loader2, RefreshCw, Undo2, Wallet, X } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type PayoutRow = {
  id: number
  affiliateId: number
  amount: string
  currency: string | null
  method: string | null
  status: string
  transactionId: string | null
  payoutDetails: string | null
  notes: string | null
  processedAt: string | null
  createdAt: string
  affiliateName: string | null
  email: string | null
  visibleAffId: string | null
  accountPayoutMethod: string | null
  accountPayoutDetails: string | null
  balance: string | null
}

type QueueResponse = {
  requests: PayoutRow[]
  history: PayoutRow[]
  awaiting: { affiliateId: number; affiliateName: string; email: string; pendingBalance: string; balance: string }[]
  totals: { requested: number; paidThisMonth: number; paidAllTime: number; availableToWithdraw: number }
}

const fetcher = (url: string) =>
  fetch(url).then(async (r) => {
    const body = await r.json()
    if (!r.ok) throw new Error(body?.error || "Failed to load")
    return body
  })

const money = (v: number | string | null | undefined) => `$${(Number(v) || 0).toFixed(2)}`
const methodLabel = (m?: string | null) => (m ? m.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—")
const daysAgo = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  return d <= 0 ? "today" : d === 1 ? "1 day ago" : `${d} days ago`
}

export default function AdminPayoutsPage() {
  const { data, error, isLoading, mutate } = useSWR<QueueResponse>("/api/admin/payment-requests", fetcher)
  const [tab, setTab] = useState<"requests" | "history" | "awaiting">("requests")
  const [openId, setOpenId] = useState<number | null>(null)
  const [mode, setMode] = useState<"pay" | "reject">("pay")
  const [txId, setTxId] = useState("")
  const [reason, setReason] = useState("")
  const [busyId, setBusyId] = useState<number | null>(null)

  const totals = data?.totals
  const requests = data?.requests ?? []
  const history = data?.history ?? []
  const awaiting = data?.awaiting ?? []
  const oldest = useMemo(() => (requests[0] ? daysAgo(requests[0].createdAt) : null), [requests])

  const open = (id: number, m: "pay" | "reject") => {
    setOpenId(id)
    setMode(m)
    setTxId("")
    setReason("")
  }

  async function settle(row: PayoutRow) {
    setBusyId(row.id)
    try {
      const res = await fetch(`/api/admin/payouts/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "pay"
            ? { action: "complete", transactionId: txId.trim() || undefined }
            : { action: "reject", reason: reason.trim() || undefined },
        ),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || "Something went wrong")
      toast.success(
        mode === "pay"
          ? `Marked ${money(row.amount)} as paid${body.emailSent ? " and emailed the publisher" : ""}.`
          : `Rejected and refunded ${money(row.amount)} to the publisher's balance.`,
      )
      setOpenId(null)
      await mutate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong")
    } finally {
      setBusyId(null)
    }
  }

  const kpis = [
    { label: "Open requests", value: money(totals?.requested), sub: `${requests.length} waiting${oldest ? ` · oldest ${oldest}` : ""}` },
    { label: "Paid this month", value: money(totals?.paidThisMonth), sub: "Completed payouts" },
    { label: "Paid all time", value: money(totals?.paidAllTime), sub: "Across all publishers" },
    { label: "In publisher balances", value: money(totals?.availableToWithdraw), sub: "Approved, not yet requested" },
  ]

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Money & risk"
        icon={Wallet}
        title="Payouts"
        description="Pay or reject publisher payout requests. Requested amounts were already taken from the publisher's balance."
        actions={
          <Button variant="glass" onClick={() => mutate()}>
            <RefreshCw /> Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k, i) => (
          <div
            key={k.label}
            className={cn(
              "rounded-[22px] p-4 ring-1 sm:p-5",
              i === 0 ? "portal-glow bg-ink text-white ring-white/10" : "bg-white text-ink ring-ink/[0.06] shadow-[0_14px_34px_-30px_rgba(28,20,66,0.35)]",
            )}
          >
            <p className={cn("text-[13px]", i === 0 ? "text-[#C9BBFF]" : "text-muted-foreground")}>{k.label}</p>
            <p className="mt-2 text-[26px] font-semibold tracking-[-0.03em] tabular-nums sm:text-[30px]">
              {isLoading ? <span className={cn("inline-block h-7 w-24 rounded-lg", i === 0 ? "portal-shimmer-dark" : "portal-shimmer")} /> : k.value}
            </p>
            <p className={cn("mt-1 text-[12px]", i === 0 ? "text-white/55" : "text-muted-foreground")}>{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-[#1C1442]/[0.055] p-1 [scrollbar-width:none]">
        {(
          [
            ["requests", `Requests (${requests.length})`],
            ["history", "History"],
            ["awaiting", `Awaiting approval (${awaiting.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors",
              tab === id ? "bg-white text-ink shadow-[0_1px_2px_rgba(28,20,66,0.08),0_4px_12px_-6px_rgba(28,20,66,0.18)]" : "text-ink/55 hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">{String(error.message || error)}</div>
      )}

      {tab === "requests" && (
        <div className="space-y-3">
          {!isLoading && requests.length === 0 && (
            <div className="rounded-[24px] bg-white p-10 text-center ring-1 ring-ink/[0.06]">
              <Check className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-3 font-semibold text-ink">No open payout requests</p>
              <p className="mt-1 text-sm text-muted-foreground">New requests from publishers will show up here.</p>
            </div>
          )}
          {requests.map((row) => {
            const destination = row.payoutDetails || row.accountPayoutDetails || "No payout details on file"
            const isOpen = openId === row.id
            return (
              <div key={row.id} className="rounded-[24px] bg-white p-5 ring-1 ring-ink/[0.06]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 font-semibold text-brand-700">
                      {(row.affiliateName || "?").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">
                        {row.affiliateName || "Unknown publisher"}{" "}
                        <span className="font-normal text-muted-foreground">· ID {row.visibleAffId ?? row.affiliateId}</span>
                      </p>
                      <p className="truncate text-[13px] text-muted-foreground">{row.email}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-[13px] lg:w-[460px]">
                    <div>
                      <p className="text-muted-foreground">Amount</p>
                      <p className="text-[18px] font-semibold tabular-nums text-ink">{money(row.amount)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground">Method</p>
                      <p className="truncate font-medium text-ink">{methodLabel(row.method || row.accountPayoutMethod)}</p>
                      <p className="truncate text-[12px] text-muted-foreground" title={destination}>{destination}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Requested</p>
                      <p className="flex items-center gap-1 font-medium text-ink">
                        <Clock3 className="h-3.5 w-3.5 text-muted-foreground" />
                        {daysAgo(row.createdAt)}
                      </p>
                      {row.status === "approved" && <p className="text-[11px] text-amber-700">Approved earlier, not paid</p>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => open(row.id, "pay")} className="bg-brand-600 hover:bg-brand-500">
                      <Check className="mr-1 h-4 w-4" />
                      Mark paid
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => open(row.id, "reject")}>
                      <Undo2 className="mr-1 h-4 w-4" />
                      Reject
                    </Button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 rounded-2xl bg-canvas p-4 ring-1 ring-ink/[0.06]">
                    {mode === "pay" ? (
                      <>
                        <p className="text-sm font-semibold text-ink">
                          Confirm you sent {money(row.amount)} to {destination}
                        </p>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          The request is marked paid and the publisher gets a confirmation email.
                        </p>
                        <Input
                          value={txId}
                          onChange={(e) => setTxId(e.target.value)}
                          placeholder="Transaction ID (optional)"
                          className="mt-3 h-11 rounded-xl bg-white"
                        />
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-semibold text-ink">Reject and refund {money(row.amount)}</p>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          The amount goes back to the publisher&apos;s withdrawable balance.
                        </p>
                        <Input
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Reason (optional, saved with the request)"
                          className="mt-3 h-11 rounded-xl bg-white"
                        />
                      </>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => settle(row)}
                        className={mode === "pay" ? "bg-brand-600 hover:bg-brand-500" : "bg-rose-600 hover:bg-rose-500"}
                      >
                        {busyId === row.id && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                        {mode === "pay" ? "Confirm paid" : "Reject & refund"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>
                        <X className="mr-1 h-4 w-4" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {tab === "history" && (
        <div className="overflow-hidden rounded-[24px] bg-white ring-1 ring-ink/[0.06]">
          {history.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">No settled payouts yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8F6FF] text-[12px] text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Publisher</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Method</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Transaction / note</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.06]">
                  {history.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{row.affiliateName}</p>
                        <p className="text-[12px] text-muted-foreground">{row.email}</p>
                      </td>
                      <td className="px-5 py-3 font-semibold tabular-nums text-ink">{money(row.amount)}</td>
                      <td className="px-5 py-3">{methodLabel(row.method)}</td>
                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ring-inset",
                            row.status === "completed"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : "bg-rose-50 text-rose-700 ring-rose-200",
                          )}
                        >
                          {row.status === "completed" ? "Paid" : "Rejected"}
                        </span>
                      </td>
                      <td className="max-w-[220px] truncate px-5 py-3 font-mono text-[12px] text-muted-foreground">
                        {row.transactionId || row.notes || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">
                        {new Date(row.processedAt || row.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "awaiting" && (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 rounded-[24px] bg-brand-50 p-5 ring-1 ring-brand-200 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-brand-900">
              These publishers have earnings from conversions that still need your approval. Approving a conversion moves it into their withdrawable balance.
            </p>
            <Button asChild size="sm" className="w-fit bg-brand-600 hover:bg-brand-500">
              <Link href="/dashboard/conversions">
                Review conversions
                <ArrowUpRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="overflow-hidden rounded-[24px] bg-white ring-1 ring-ink/[0.06]">
            {awaiting.length === 0 ? (
              <p className="p-10 text-center text-sm text-muted-foreground">Nothing waiting for approval.</p>
            ) : (
              <ul className="divide-y divide-ink/[0.06]">
                {awaiting.map((a) => (
                  <li key={a.affiliateId} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Wallet className="h-4 w-4 shrink-0 text-brand-600" />
                      <div className="min-w-0">
                        <Link href={`/dashboard/affiliates/${a.affiliateId}`} className="truncate font-medium text-ink hover:underline">
                          {a.affiliateName}
                        </Link>
                        <p className="truncate text-[12px] text-muted-foreground">{a.email}</p>
                      </div>
                    </div>
                    <div className="text-right text-[13px]">
                      <p className="font-semibold tabular-nums text-ink">{money(a.pendingBalance)} pending</p>
                      <p className="text-muted-foreground">{money(a.balance)} withdrawable</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
