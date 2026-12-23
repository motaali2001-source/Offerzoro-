"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Loader2, LogIn, Pause, Play, Scale, X } from "lucide-react"
import { noteImpersonation, setPublisherStatus } from "@/app/actions/admin-console"
import { fixPublisherBalance } from "@/app/actions/reversals"
import { admin } from "@/lib/auth-client"
import type { BalanceRow } from "@/lib/admin/ledger"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

/** Header buttons on a publisher's admin page. */
export function PublisherActions({ id, userId, status }: { id: number; userId: string | null; status: string }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [signingIn, setSigningIn] = useState(false)

  const change = (next: "active" | "suspended" | "rejected", confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return
    start(async () => {
      const res = await setPublisherStatus(id, next)
      if ("error" in res) toast.error(res.error)
      else {
        toast.success(next === "active" ? "Publisher is active" : next === "suspended" ? "Publisher suspended" : "Application rejected")
        router.refresh()
      }
    })
  }

  const signInAs = async () => {
    if (!userId) return toast.error("This publisher has no login account to sign in as.")
    setSigningIn(true)
    const noted = await noteImpersonation(id)
    if ("error" in noted) {
      setSigningIn(false)
      return toast.error(noted.error)
    }
    const { error } = await admin.impersonateUser({ userId })
    if (error) {
      setSigningIn(false)
      return toast.error(error.message || "Couldn't sign in as this publisher.")
    }
    window.location.href = "/publisher"
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" ? (
        <>
          <Button onClick={() => change("active")} disabled={busy} className="bg-emerald-600 shadow-none hover:bg-emerald-500">
            {busy ? <Loader2 className="animate-spin" /> : <Check />} Approve
          </Button>
          <Button variant="outline" onClick={() => change("rejected", "Reject this application?")} disabled={busy} className="text-[#FF8A80]">
            <X /> Reject
          </Button>
        </>
      ) : status === "active" ? (
        <Button variant="outline" onClick={() => change("suspended", "Suspend this publisher? Their links and offerwalls stop earning until you reactivate them.")} disabled={busy}>
          <Pause /> Suspend
        </Button>
      ) : (
        <Button variant="outline" onClick={() => change("active")} disabled={busy}>
          <Play /> Reactivate
        </Button>
      )}
      <Button variant="outline" onClick={signInAs} disabled={signingIn || !userId} title="See the panel exactly as this publisher does">
        {signingIn ? <Loader2 className="animate-spin" /> : <LogIn />} Login as
      </Button>
    </div>
  )
}

/** Stored balance next to what conversions and payouts say it should be. */
export function BalanceCheck({ id, initial, paidOut, open }: { id: number; initial: BalanceRow | null; paidOut: number; open: { count: number; amount: number } }) {
  const [row, setRow] = useState(initial)
  const [busy, start] = useTransition()
  if (!row) return null
  const off = Math.abs(row.diff) >= 0.01 || Math.abs(row.pendingDiff) >= 0.01

  const fix = () => {
    if (
      !window.confirm(
        `Set the available balance to ${formatMoney(row.expected.available)} (now ${formatMoney(row.stored.available)}) and pending to ${formatMoney(row.expected.pending)}?`,
      )
    )
      return
    start(async () => {
      const res = await fixPublisherBalance(id)
      if ("error" in res) return void toast.error(res.error)
      setRow({ ...row, stored: row.expected, diff: 0, pendingDiff: 0 })
      toast.success("Balance fixed")
    })
  }

  return (
    <div id="balance" className="scroll-mt-24 space-y-3">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Available to withdraw", value: formatMoney(row.stored.available), tone: row.stored.available < 0 ? "text-[#FF8A80]" : "text-[#ECEBF5]" },
          { label: "Pending approval", value: formatMoney(row.stored.pending), tone: "text-[#ECEBF5]" },
          { label: "Payout requests", value: formatMoney(open.amount), hint: `${open.count} open`, tone: "text-[#ECEBF5]" },
          { label: "Paid out, all time", value: formatMoney(paidOut), tone: "text-[#ECEBF5]" },
        ].map((m) => (
          <div key={m.label} className="rounded-lg border border-white/[0.08] px-3 py-2.5">
            <dt className="truncate text-[12px] text-[#A3A1B5]">{m.label}</dt>
            <dd className={cn("mt-0.5 truncate text-[17px] font-semibold tabular-nums", m.tone)}>{m.value}</dd>
            {m.hint && <dd className="text-[11.5px] text-[#8A889C]">{m.hint}</dd>}
          </div>
        ))}
      </dl>
      {off ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#FFC857]/30 bg-[#FFC857]/[0.12] px-4 py-3">
          <Scale className="h-5 w-5 shrink-0 text-[#FFC857]" />
          <p className="min-w-0 flex-1 text-[13px] text-[#FFC857]">
            From conversions and payouts, available should be <b className="font-semibold">{formatMoney(row.expected.available)}</b> and pending{" "}
            <b className="font-semibold">{formatMoney(row.expected.pending)}</b>. The stored balance is off by{" "}
            <b className="font-semibold">
              {row.diff > 0 ? "+" : ""}
              {formatMoney(row.diff)}
            </b>
            .
          </p>
          <Button size="sm" onClick={fix} disabled={busy} className="bg-[#9A5B00] text-white hover:bg-[#7F4B00]">
            {busy ? <Loader2 className="animate-spin" /> : <Scale />} Fix balance
          </Button>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-[12.5px] text-[#4BE3B0]">
          <Check className="h-3.5 w-3.5" /> Balance matches approved earnings minus payouts.
        </p>
      )}
    </div>
  )
}
