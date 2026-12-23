"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Loader2, Undo2 } from "lucide-react"
import { takeBackReversals, type ReversalRow } from "@/app/actions/reversals"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

export function ReversalsPanel({ initial }: { initial: { rows: ReversalRow[]; held: { count: number; amount: number } } }) {
  const [rows, setRows] = useState(initial.rows)
  const [busy, start] = useTransition()
  const [busyId, setBusyId] = useState<number | null>(null)
  const held = rows.filter((r) => r.held)
  const heldAmount = held.reduce((s, r) => s + r.amount, 0)

  const takeBack = (ids?: number[]) =>
    start(async () => {
      try {
        const res = await takeBackReversals(ids)
        const now = new Date().toISOString()
        setRows((list) => list.map((r) => (r.held && (!ids || (r.chargebackId && ids.includes(r.chargebackId))) ? { ...r, held: false, takenBackAt: now } : r)))
        toast.success(res.count ? `Took back ${formatMoney(res.amount)} from ${res.count} reversal${res.count === 1 ? "" : "s"}` : "Nothing left to take back")
      } catch {
        toast.error("Couldn't take the money back. Please try again.")
      } finally {
        setBusyId(null)
      }
    })

  return (
    <div className="space-y-4">
      {held.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#FF8A80]/30 bg-[#FF8A80]/[0.12] px-4 py-3">
          <Undo2 className="h-5 w-5 shrink-0 text-[#FF8A80]" />
          <p className="min-w-0 flex-1 text-[13.5px] text-[#FF8A80]">
            <b className="font-semibold">{held.length} older reversal{held.length === 1 ? "" : "s"}</b> from before money was taken back automatically.{" "}
            {formatMoney(heldAmount)} is still on publisher balances.
          </p>
          <Button size="sm" onClick={() => takeBack()} disabled={busy} className="bg-[#D93D42] text-white hover:bg-[#E5484D]">
            {busy && busyId === null ? <Loader2 className="animate-spin" /> : <Undo2 />} Take back all
          </Button>
        </div>
      )}

      <Panel
        title={`Reversed conversions (${rows.length})`}
        description="AdBreak took these back. The publisher's earnings come off their balance automatically, and offerwall users lose the points."
        bodyClassName="px-0 pb-0"
      >
        {rows.length === 0 ? (
          <EmptyState icon={Undo2} title="No reversals" description="When AdBreak reverses a conversion it shows up here, and the money is taken back right away." className="py-10" />
        ) : (
          <div className="overflow-x-auto border-t border-white/[0.08]">
            <table className="w-full min-w-[820px] text-[13.5px]">
              <thead className="bg-white/[0.025] text-[12px] text-[#A3A1B5]">
                <tr>
                  <th className="px-5 py-2.5 text-left font-medium">Conversion</th>
                  <th className="px-3 py-2.5 text-left font-medium">Publisher</th>
                  <th className="px-3 py-2.5 text-right font-medium">Revenue lost</th>
                  <th className="px-3 py-2.5 text-right font-medium">Taken back</th>
                  <th className="px-3 py-2.5 text-left font-medium">Why</th>
                  <th className="px-5 py-2.5 text-right font-medium">Money</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {rows.map((r) => (
                  <tr key={r.conversionId} className="hover:bg-white/[0.025]">
                    <td className="px-5 py-2.5">
                      <Link href={`/dashboard/conversions?open=${r.conversionId}`} className="font-medium text-[#ECEBF5] hover:text-[#B9A9FF]">
                        {r.offer}
                      </Link>
                      <span className="block text-[12px] text-[#8A889C]">
                        #{r.conversionId} · {when(r.date)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <Link href={`/dashboard/affiliates/${r.publisherId}`} className="text-[#ECEBF5] hover:text-[#B9A9FF]">
                        {r.publisher}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(r.revenue)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#FF8A80]">−{formatMoney(r.amount)}</td>
                    <td className="max-w-[240px] truncate px-3 py-2.5 text-[12.5px] text-[#A3A1B5]" title={r.reason ?? undefined}>
                      {r.reason ?? "—"}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {r.held ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            setBusyId(r.chargebackId)
                            if (r.chargebackId) takeBack([r.chargebackId])
                          }}
                          className="text-[#FF8A80]"
                        >
                          {busy && busyId === r.chargebackId ? <Loader2 className="animate-spin" /> : <Undo2 />} Take back
                        </Button>
                      ) : (
                        <span className={cn("text-[12.5px]", "text-[#4BE3B0]")}>Taken back{r.takenBackAt ? ` ${when(r.takenBackAt)}` : ""}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
