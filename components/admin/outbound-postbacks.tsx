"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { AlertTriangle, CheckCircle2, Clock3, RotateCcw, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel, StatTile, EmptyState } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import { formatMoney } from "@/lib/money"
import { retryOutboundPostbacks } from "@/app/actions/postbacks"
import type { OutboundSummary } from "@/lib/postback/outbound"

const STATUS: Record<string, { label: string; className: string }> = {
  sent: { label: "Delivered", className: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0] ring-[#4BE3B0]/30" },
  queued: { label: "Sending", className: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF] ring-[#6CCBFF]/30" },
  sending: { label: "Sending", className: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF] ring-[#6CCBFF]/30" },
  retry: { label: "Retrying", className: "bg-[#FFC857]/[0.12] text-[#FFC857] ring-[#FFC857]/30" },
  failed: { label: "Failed", className: "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" },
  skipped: { label: "Not needed", className: "bg-[#8B6CFF]/[0.12] text-[#A3A1B5] ring-white/10" },
}

/**
 * Every postback OfferZoro sends: the publisher's own postback (their payout
 * after your margin) and offerwall reward postbacks. Failed ones retry on
 * their own; this shows where each one stands and can retry them now.
 */
export function OutboundPostbacks({ initial }: { initial: OutboundSummary }) {
  const [data, setData] = useState(initial)
  const [pending, start] = useTransition()

  const retry = (ids?: number[]) =>
    start(async () => {
      try {
        const r = await retryOutboundPostbacks(ids)
        setData(r.summary)
        const total = r.sent + r.retrying + r.failed + r.skipped
        if (!total) toast.message("Nothing to retry")
        else if (r.sent === total) toast.success(`${r.sent} postback${r.sent === 1 ? "" : "s"} delivered`)
        else toast.warning(`${r.sent} delivered, ${r.retrying + r.failed} still not answering (retrying automatically)`)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Couldn't retry")
      }
    })

  return (
    <Panel
      icon={Send}
      title="Postbacks we send"
      description="Your publishers' postbacks (their payout after your margin) and offerwall rewards. Anything their server doesn't accept is retried automatically for 36 hours: after 1 min, 5 min, 15 min, 1 h, 3 h, 8 h and 24 h."
      action={
        <Button variant="outline" size="sm" className="gap-1.5" disabled={pending || data.failed + data.retrying === 0} onClick={() => retry()}>
          <RotateCcw className="h-4 w-4" /> {pending ? "Retrying…" : "Retry all now"}
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 px-5 pt-4 lg:grid-cols-4">
        <StatTile icon={CheckCircle2} tone="green" label="Delivered (24 h)" value={data.sent24h.toLocaleString("en-US")} />
        <StatTile icon={Send} tone="sky" label="Sending now" value={data.waiting.toLocaleString("en-US")} />
        <StatTile icon={Clock3} tone="amber" label="Retrying" value={data.retrying.toLocaleString("en-US")} />
        <StatTile icon={AlertTriangle} tone="rose" label="Gave up" value={data.failed.toLocaleString("en-US")} hint={data.failed ? "Fix the URL, then Retry" : undefined} />
      </div>

      {data.rows.length === 0 ? (
        <EmptyState className="m-5" icon={Send} title="Nothing sent yet" description="When a conversion is approved, the publisher's postback shows up here." />
      ) : (
        <div className="mt-4 overflow-x-auto border-t border-oz-line">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="text-[12.5px] text-oz-muted">
              <tr>
                <th className="px-5 py-2.5 font-semibold">Postback</th>
                <th className="px-3 py-2.5 font-semibold">Publisher</th>
                <th className="px-3 py-2.5 font-semibold">Payout</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Last answer</th>
                <th className="px-3 py-2.5 font-semibold">When</th>
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-oz-line">
              {data.rows.map((row) => {
                const s = STATUS[row.status] ?? STATUS.skipped
                return (
                  <tr key={row.id} className="align-top">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-oz-ink">
                        {row.kind === "publisher" ? "Publisher postback" : "Offerwall reward"}
                        {row.event === "rejected" && <span className="ml-1 font-normal text-oz-muted">(take back)</span>}
                      </p>
                      <p className="max-w-[220px] truncate text-[12px] text-oz-muted">
                        Conversion #{row.conversionId}
                        {row.offerName ? ` · ${row.offerName}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-mono text-[12.5px]">{row.publisher ? `#${row.publisher}` : "—"}</td>
                    <td className="px-3 py-3 tabular-nums">{row.payout ? formatMoney(Number(row.payout)) : "—"}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-inset ${s.className}`}>{s.label}</span>
                      {row.attempts > 0 && <p className="mt-1 text-[11.5px] text-oz-muted">{row.attempts} attempt{row.attempts === 1 ? "" : "s"}</p>}
                    </td>
                    <td className="max-w-[300px] px-3 py-3">
                      <p className="line-clamp-2 break-words text-[12.5px] text-oz-body">{row.lastResponse || "—"}</p>
                      {row.lastUrl && <p className="mt-0.5 truncate font-mono text-[11px] text-oz-muted" title={row.lastUrl}>{row.lastUrl}</p>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[12.5px] text-oz-muted">
                      {row.status === "retry" && row.nextAttemptAt ? (
                        <>
                          Next try <LocalTime value={row.nextAttemptAt} mode="short" />
                        </>
                      ) : (
                        <LocalTime value={row.updatedAt} mode="short" />
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {(row.status === "failed" || row.status === "retry") && (
                        <Button variant="ghost" size="sm" disabled={pending} onClick={() => retry([row.id])}>
                          Retry
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
