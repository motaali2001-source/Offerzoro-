"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, RefreshCw, Send, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState, Panel, StatTile } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import {
  getRewardPostbacks,
  resendFailedRewardPostbacks,
  resendRewardPostback,
  type RewardPostbackData,
} from "@/app/actions/offerwall-console"

type Filter = "all" | "failed" | "sent"

export function RewardPostbacksPanel({ wallId, initial }: { wallId: number | null; initial: RewardPostbackData }) {
  const [data, setData] = useState(initial)
  const [filter, setFilter] = useState<Filter>("all")
  const [loading, startLoad] = useTransition()
  const [busy, setBusy] = useState<number | "all" | null>(null)
  const [open, setOpen] = useState<number | null>(null)

  function reload(f: Filter = filter) {
    startLoad(async () => {
      try {
        setData(await getRewardPostbacks({ wallId, status: f === "all" ? null : f }))
      } catch {
        toast.error("Couldn't load postbacks")
      }
    })
  }

  async function resend(id: number) {
    setBusy(id)
    try {
      const r = await resendRewardPostback(id)
      if (!r.ok) toast.error(r.error)
      else if (r.status === "sent") toast.success(`Delivered (${r.response})`)
      else toast.error(`Still failing: ${r.response}`)
      reload()
    } catch {
      toast.error("Couldn't resend")
    } finally {
      setBusy(null)
    }
  }

  async function resendAll() {
    setBusy("all")
    try {
      const r = await resendFailedRewardPostbacks(wallId)
      if (r.tried === 0) toast.success("Nothing failed in the last 7 days")
      else toast.success(`Resent ${r.tried}: ${r.sent} delivered, ${r.failed} still failing`)
      reload()
    } catch {
      toast.error("Couldn't resend")
    } finally {
      setBusy(null)
    }
  }

  const s = data.stats
  const rate7 = s.sent7d + s.failed7d ? (s.sent7d / (s.sent7d + s.failed7d)) * 100 : null

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Send} label="Delivered, 24h" value={s.sent24h.toLocaleString("en-US")} highlight />
        <StatTile icon={XCircle} tone="rose" label="Failed, 24h" value={s.failed24h.toLocaleString("en-US")} />
        <StatTile icon={CheckCircle2} tone="green" label="Success rate, 7 days" value={rate7 === null ? "—" : `${rate7.toFixed(1)}%`} />
        <StatTile icon={AlertTriangle} tone="amber" label="Failed, 7 days" value={s.failed7d.toLocaleString("en-US")} hint="Can be resent" />
      </div>

      {data.wallsWithoutUrl.length > 0 && (
        <div className="flex items-start gap-3 rounded-[20px] bg-amber-50 px-4 py-3 ring-1 ring-inset ring-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="text-[13.5px] text-amber-900">
            {data.wallsWithoutUrl.length === 1 ? "This live wall has" : `${data.wallsWithoutUrl.length} live walls have`} no reward postback URL, so their
            users are never credited automatically:{" "}
            {data.wallsWithoutUrl.slice(0, 6).map((w, i) => (
              <span key={w.id}>
                {i > 0 ? ", " : ""}
                <Link href={`/dashboard/offerwalls/${w.id}?tab=settings`} className="font-semibold underline-offset-2 hover:underline">
                  {w.name}
                </Link>
              </span>
            ))}
            {data.wallsWithoutUrl.length > 6 ? "…" : ""}
          </p>
        </div>
      )}

      <Panel
        icon={Send}
        title="Reward postbacks"
        description="Each call we made to a publisher's server to credit their user. A failed one means the user may not have their points yet."
        action={
          <Button size="sm" variant="outline" onClick={resendAll} disabled={busy !== null || s.failed7d === 0} className="gap-1.5">
            <RefreshCw className={`h-4 w-4 ${busy === "all" ? "animate-spin" : ""}`} /> Resend failed
          </Button>
        }
        bodyClassName="px-0 sm:px-0"
      >
        <div className="flex gap-1.5 px-5 pb-3 sm:px-6">
          {(["all", "failed", "sent"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f)
                reload(f)
              }}
              className={`pressable rounded-full px-3.5 py-1.5 text-[13px] font-semibold capitalize ring-1 ring-inset ${
                filter === f ? "bg-[#1C1442] text-white ring-[#1C1442]" : "bg-white text-[#1C1442] ring-[#1C1442]/10"
              }`}
            >
              {f === "sent" ? "Delivered" : f}
            </button>
          ))}
        </div>
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {data.rows.length === 0 ? (
            <EmptyState icon={Send} title="No reward postbacks yet" description="They appear here as soon as a wall user completes an offer." />
          ) : (
            <ul className="divide-y divide-[#1C1442]/[0.06]">
              {data.rows.map((r) => (
                <li key={r.id} style={{ contentVisibility: "auto", containIntrinsicSize: "0 72px" }}>
                  <div className="flex items-center gap-3 px-5 py-3 sm:px-6">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        r.status === "sent" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {r.status === "sent" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    </span>
                    <button type="button" onClick={() => setOpen((v) => (v === r.id ? null : r.id))} className="min-w-0 flex-1 text-left">
                      <p className="truncate text-[13.5px] font-semibold text-[#1C1442]">
                        {r.status === "sent" ? "Delivered" : "Failed"} · user <span className="font-mono">{r.userId ?? "—"}</span>
                        {wallId === null && r.wallName ? <span className="font-medium text-[#6B6589]"> · {r.wallName}</span> : null}
                      </p>
                      <p className="truncate text-[12.5px] text-[#6B6589]">
                        {r.response ?? "—"} · <LocalTime value={r.lastAttemptAt} mode="short" />
                        {r.attempts > 1 ? ` · ${r.attempts} tries` : ""}
                      </p>
                    </button>
                    {r.status !== "sent" && (
                      <Button size="sm" variant="outline" onClick={() => resend(r.id)} disabled={busy !== null} className="gap-1.5">
                        <RefreshCw className={`h-4 w-4 ${busy === r.id ? "animate-spin" : ""}`} />
                        <span className="hidden sm:inline">Resend</span>
                      </Button>
                    )}
                    <ChevronDown className={`h-4 w-4 shrink-0 text-[#6B6589] transition ${open === r.id ? "rotate-180" : ""}`} />
                  </div>
                  {open === r.id && (
                    <div className="space-y-2 px-5 pb-4 sm:px-6">
                      <div className="rounded-2xl bg-[#F8F6FF] px-3.5 py-2.5">
                        <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[#6B6589]">URL called</p>
                        <p className="mt-0.5 break-all font-mono text-[12.5px] text-[#1C1442]">{r.url ?? "—"}</p>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#6B6589]">
                        {r.clickId && <span>Click {r.clickId}</span>}
                        <span>
                          First sent <LocalTime value={r.createdAt} mode="short" />
                        </span>
                        {r.conversionId && (
                          <Link href={`/dashboard/conversions?open=${r.conversionId}`} className="inline-flex items-center gap-1 font-semibold text-[#5537EE]">
                            Conversion #{r.conversionId} <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </div>
  )
}
