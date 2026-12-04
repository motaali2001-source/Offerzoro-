"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/shared/ui-kit"
import { formatMoney } from "@/lib/money"
import { applyPostbackRepair, previewPostbackRepair, type RepairItem, type RepairPreview } from "@/app/actions/postbacks"

const DAYS = [7, 14, 30, 60]

function Row({ item }: { item: RepairItem }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold text-[#001F33]">
          {item.conversionId ? `#${item.conversionId} · ` : ""}
          {item.offer}
        </p>
        <p className="truncate text-[12px] text-[#546878]">{item.publisher}</p>
      </div>
      <p className="shrink-0 text-right text-[13px] tabular-nums">
        {item.oldPayout !== null ? <span className="text-[#546878] line-through">{formatMoney(item.oldPayout)}</span> : <span className="text-[#546878]">missing</span>}{" "}
        <span className="font-semibold text-[#001F33]">{formatMoney(item.newPayout)}</span>
      </p>
    </li>
  )
}

/**
 * Finds conversions recorded at the wrong amount (a milestone paid as the
 * whole offer, sub-cent payouts rounded to cents) and milestones dropped as
 * duplicates, using the network's own postback values. Preview first.
 */
export function PostbackRepair() {
  const [days, setDays] = useState(14)
  const [preview, setPreview] = useState<RepairPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [applying, setApplying] = useState(false)
  const [includeApproved, setIncludeApproved] = useState(false)
  const [confirm, setConfirm] = useState(false)

  async function check(d = days) {
    setLoading(true)
    setConfirm(false)
    try {
      setPreview(await previewPostbackRepair(d))
    } catch {
      toast.error("Couldn't check conversions")
    } finally {
      setLoading(false)
    }
  }

  async function apply() {
    if (!confirm) {
      setConfirm(true)
      return
    }
    setApplying(true)
    try {
      const r = await applyPostbackRepair({ days, includeApproved })
      toast.success(
        `Fixed ${r.corrected} amount${r.corrected === 1 ? "" : "s"} (${formatMoney(r.delta, { sign: true })}) and recorded ${r.replayed} missed milestone${r.replayed === 1 ? "" : "s"}`,
      )
      await check()
    } catch {
      toast.error("Couldn't apply the repair")
    } finally {
      setApplying(false)
      setConfirm(false)
    }
  }

  const p = preview
  const nothing = p && p.corrections.pending.length + p.corrections.approved.length + p.replays.length === 0
  const willChange = p ? p.corrections.pending.length + (includeApproved ? p.corrections.approved.length : 0) + p.replays.length : 0

  return (
    <Panel
      icon={Wrench}
      title="Fix payout mismatches"
      description="Re-checks recent conversions against what the network actually sent: milestones paid as the whole offer, amounts rounded to cents, and milestones that were dropped as duplicates."
    >
      <div className="flex flex-wrap items-center gap-2">
        {DAYS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setDays(d)
              setPreview(null)
            }}
            className={`pressable rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 ring-inset ${
              days === d ? "bg-[#001F33] text-white ring-[#001F33]" : "bg-white text-[#001F33] ring-[#001F33]/10"
            }`}
          >
            Last {d} days
          </button>
        ))}
        <Button size="sm" onClick={() => check()} disabled={loading} className="gap-1.5">
          {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Wrench className="h-4 w-4" />}
          Check
        </Button>
      </div>

      {nothing && <p className="mt-4 text-[13.5px] text-[#546878]">Everything matches what the networks sent. Nothing to fix.</p>}

      {p && !nothing && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F4F9FC] px-3.5 py-2.5">
              <p className="text-[12px] text-[#546878]">Pending, wrong amount</p>
              <p className="text-[17px] font-semibold tabular-nums text-[#001F33]">
                {p.corrections.pending.length} · {formatMoney(p.totals.pendingDelta, { sign: true })}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F4F9FC] px-3.5 py-2.5">
              <p className="text-[12px] text-[#546878]">Approved, wrong amount</p>
              <p className="text-[17px] font-semibold tabular-nums text-[#001F33]">
                {p.corrections.approved.length} · {formatMoney(p.totals.approvedDelta, { sign: true })}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F4F9FC] px-3.5 py-2.5">
              <p className="text-[12px] text-[#546878]">Missed milestones</p>
              <p className="text-[17px] font-semibold tabular-nums text-[#001F33]">
                {p.replays.length} · {formatMoney(p.totals.replayPayout, { sign: true })}
              </p>
            </div>
          </div>

          <ul className="max-h-80 divide-y divide-[#001F33]/[0.06] overflow-y-auto rounded-2xl px-3.5 ring-1 ring-inset ring-[#001F33]/[0.06]">
            {[...p.corrections.pending, ...p.corrections.approved, ...p.replays].slice(0, 60).map((item) => (
              <Row key={item.key} item={item} />
            ))}
          </ul>

          {p.corrections.approved.length > 0 && (
            <label className="flex items-start gap-2.5 text-[13.5px] text-[#001F33]">
              <input type="checkbox" checked={includeApproved} onChange={(e) => setIncludeApproved(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0279B0]" />
              <span>
                Also fix approved conversions. This changes publishers&apos; withdrawable balances by{" "}
                <b>{formatMoney(p.totals.approvedDelta, { sign: true })}</b>. A balance can go below zero if they already withdrew.
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] text-[#546878]">
              Publishers&apos; users already given points keep them. Missed milestones send their reward postback as usual.
            </p>
            <Button onClick={apply} disabled={applying || willChange === 0} variant={confirm ? "destructive" : "default"}>
              {applying ? "Fixing…" : confirm ? `Tap again to fix ${willChange}` : `Fix ${willChange}`}
            </Button>
          </div>
        </div>
      )}
    </Panel>
  )
}
