import { CheckCircle2, Clock3, Undo2, XCircle } from "lucide-react"
import { formatMoney } from "@/lib/money"

const outcomes = [
  ["approved", "Approved", CheckCircle2],
  ["pending", "Pending", Clock3],
  ["chargeback", "Chargebacks", Undo2],
  ["rejected", "Rejected", XCircle],
] as const

type Row = { status: string; count: number; payout?: string | number }

/** Only aggregate the rows in the current result. Never infer earnings from non-approved payouts. */
export function summarizeConversions(rows: { status: string | null; payout?: string | number | null }[]): Row[] {
  return outcomes.map(([status]) => {
    const matches = rows.filter((row) => row.status === status)
    return { status, count: matches.length, payout: matches.reduce((sum, row) => sum + Number(row.payout || 0), 0) }
  })
}

export function Outcomes({ rows, scope, amountLabel = "Payout", active, onSelect, disabled }: {
  rows: Row[]
  scope: string
  amountLabel?: string
  active?: string
  onSelect?: (status: string) => void
  disabled?: boolean
}) {
  const total = rows.reduce((n, r) => n + r.count, 0)
  const approved = rows.find((r) => r.status === "approved")?.count ?? 0
  return (
    <section className="oz-outcomes" aria-label="Conversion outcomes">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-bold">{total.toLocaleString("en-US")} {total === 1 ? "conversion" : "conversions"}</h2>
        <span className="text-xs text-oz-muted">{scope} {total > 0 && ` · ${(100 * approved / total).toFixed(1)}% approved`}</span>
      </div>
      <div className="oz-distribution" aria-hidden="true">
        {outcomes.map(([key]) => (
          <i key={key} data-outcome={key} style={{ width: `${total ? 100 * (rows.find((r) => r.status === key)?.count ?? 0) / total : 0}%` }} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {outcomes.map(([key, label, Icon]) => {
          const row = rows.find((r) => r.status === key)
          const count = row?.count ?? 0
          const body = (
            <>
              <span className="flex items-center gap-1.5 text-[13px] font-semibold"><Icon size={16} />{label}</span>
              <span className="my-1 flex flex-wrap items-baseline gap-x-2">
                <strong className="text-2xl tracking-tight">{count.toLocaleString("en-US")}</strong>
                <span className="text-xs text-oz-muted">{total ? `${(count * 100 / total).toFixed(1)}%` : "—"}</span>
              </span>
              <span className="block text-xs text-oz-muted">
                {row && row.payout == null ? "No payout" : <>{key === "rejected" ? "Not earned" : key === "chargeback" ? "Reversed" : amountLabel} <b>{formatMoney(row?.payout ?? 0)}</b></>}
              </span>
            </>
          )
          return onSelect ? (
            <button key={key} type="button" data-outcome={key} aria-pressed={active === key} disabled={disabled}
              onClick={() => onSelect(active === key ? "" : key)}>{body}</button>
          ) : <div key={key} data-outcome={key}>{body}</div>
        })}
      </div>
    </section>
  )
}
