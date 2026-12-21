"use client"

import { useState } from "react"
import { Search } from "lucide-react"
import type { PublisherReversal } from "@/lib/reversals/report"
import { StatusChip, Surface } from "./studio"
import { formatMoney } from "@/lib/money"

const source = { network: "Advertiser", admin: "OfferZoro", rule: "Automatic check" }

export function ChargebackList({ rows, total }: { rows: PublisherReversal[]; total: number }) {
  const [status, setStatus] = useState("")
  const [search, setSearch] = useState("")
  const query = search.trim().toLowerCase()
  const results = rows.filter((r) => (!status || r.status === status) &&
    [r.offer, r.reason, r.subId, r.country, String(r.id)].some((field) => field?.toLowerCase().includes(query)))
  return (
    <Surface className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-lg font-bold">Conversion details</h2>
          <p className="text-[13px] text-oz-muted" role="status">{results.length} of {rows.length} shown{total > rows.length ? ` · Latest ${rows.length} of ${total}` : ""}</p>
        </div>
        <label className="flex min-w-0 grow items-center gap-2 rounded-xl border border-oz-field bg-oz-soft px-3 sm:max-w-sm">
          <Search size={16} className="text-oz-muted" />
          <input type="search" className="h-10 min-w-0 flex-1 bg-transparent text-sm" aria-label="Search affected conversions"
            placeholder="Offer, reason, country or ID" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="oz-switch" role="group" aria-label="Filter conversion details">
          {[["", "All"], ["chargeback", "Chargebacks"], ["rejected", "Rejected"]].map(([key, label]) =>
            <button key={key} type="button" aria-pressed={key === status} onClick={() => setStatus(key)}>{label}</button>)}
        </div>
      </div>
      <ul className="divide-y divide-oz-line">
        {results.map((r) => (
          <li key={r.id} className="oz-record grid grid-cols-[1fr_auto] gap-3 px-5 py-4 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] lg:items-center">
            <div>
              <p className="font-semibold">{r.offer}</p>
              <p className="mt-1 text-xs text-oz-muted">
                {new Date(r.date).toLocaleDateString("en-GB", {day:"numeric", month:"short", year:"numeric", timeZone:"Asia/Kolkata"})} · #{r.id} {r.country}
              </p>
              {r.subId && <p className="mt-1 text-xs text-oz-muted">Sub ID · {r.subId}</p>}
            </div>
            <div className="col-span-full row-start-2 lg:col-auto lg:row-auto">
              <p className="text-oz-body">{r.reason || "No reason provided"}</p>
              <p className="mt-1 text-xs text-oz-muted">{source[r.by]}</p>
            </div>
            <div className="text-right">
              <p className="mb-1 font-bold tabular-nums">{formatMoney(r.payout)}</p>
              <StatusChip status={r.status} />
            </div>
          </li>
        ))}
      </ul>
      {!results.length && <p className="p-6 text-center text-sm text-oz-muted">No matching records. Try another search or select All.</p>}
    </Surface>
  )
}
