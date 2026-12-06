"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, FolderOpen, Search, ShieldAlert, ShieldCheck, Users } from "lucide-react"
import { addReviewNote, setReviewStatus, type PublisherRiskProfile, type RiskDashboard } from "@/app/actions/fraud"
import { formatSeconds, FAST_SECONDS } from "@/lib/fraud-risk"
import { Panel, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

const LEVEL = {
  high: { chip: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-100 text-red-700" },
  medium: { chip: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-100 text-amber-700" },
  low: { chip: "border-emerald-200 bg-emerald-50 text-emerald-700", dot: "bg-emerald-100 text-emerald-700" },
} as const

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`)

function Metric({ label, value, detail, flagged }: { label: string; value: string; detail: string; flagged: boolean }) {
  return (
    <div className={cn("rounded-xl p-3 ring-1", flagged ? "bg-amber-50 ring-amber-200" : "bg-[#F7F8FA] ring-[#0F1222]/[0.05]")}>
      <p className="flex items-center gap-1.5 text-[12px] text-[#5F6479]">
        {flagged ? <AlertTriangle className="h-3.5 w-3.5 text-amber-600" /> : <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />}
        {label}
      </p>
      <p className="mt-1 text-[17px] font-semibold tabular-nums text-[#0F1222]">{value}</p>
      <p className="mt-0.5 text-[12px] text-[#5F6479]">{detail}</p>
    </div>
  )
}

export function FraudRiskManager({ initialData }: { initialData: RiskDashboard }) {
  const [data, setData] = useState(initialData)
  const [query, setQuery] = useState("")
  const [level, setLevel] = useState("all")
  const [withTraffic, setWithTraffic] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(initialData.profiles[0]?.affiliateId ?? null)
  const [note, setNote] = useState("")
  const [isPending, startTransition] = useTransition()
  const selected = data.profiles.find((p) => p.affiliateId === selectedId) || null

  const profiles = useMemo(
    () =>
      data.profiles.filter((p) => {
        const text = `${p.name} ${p.email} ${p.visibleAffId || ""}`.toLowerCase()
        return (
          (!query || text.includes(query.toLowerCase())) &&
          (level === "all" || p.risk.level === level) &&
          (!withTraffic || p.metrics.clicks > 0 || p.metrics.conversions > 0)
        )
      }),
    [data.profiles, query, level, withTraffic],
  )

  const mutateStatus = (profile: PublisherRiskProfile, status: string) =>
    startTransition(async () => {
      await setReviewStatus(profile.affiliateId, status, profile.risk.score)
      setData((cur) => ({
        ...cur,
        profiles: cur.profiles.map((p) => (p.affiliateId === profile.affiliateId ? { ...p, review: { ...p.review, status, reviewedAt: new Date().toISOString() } } : p)),
      }))
    })

  const saveNote = () => {
    if (!selected || !note.trim()) return
    const message = note.trim()
    startTransition(async () => {
      await addReviewNote(selected.affiliateId, message)
      setData((cur) => ({
        ...cur,
        profiles: cur.profiles.map((p) =>
          p.affiliateId === selected.affiliateId
            ? { ...p, review: { ...p.review, notes: [...p.review.notes, { id: String(Date.now()), author: "You", message, createdAt: new Date().toISOString() }] } }
            : p,
        ),
      }))
      setNote("")
    })
  }

  const flagged = (key: string) => !!selected?.risk.signals.some((s) => s.key === key || (key === "ip_spread" && s.key === "top_ip"))

  return (
    <div className="space-y-5">
      <StatGrid>
        <StatTile icon={Users} label={`Publishers with traffic · ${data.windowDays} days`} value={data.summary.active} hint={`${data.summary.total} publishers in total`} />
        <StatTile icon={ShieldAlert} tone="rose" label="High risk" value={data.summary.high} hint="Look at these first" />
        <StatTile icon={AlertTriangle} tone="amber" label="Medium risk" value={data.summary.medium} />
        <StatTile icon={FolderOpen} tone="ink" label="Open cases" value={data.summary.openCases} hint="Medium or high, not yet cleared" />
      </StatGrid>

      <p className="text-[13px] text-[#5F6479]">
        Signals use each publisher&apos;s own clicks from the last {data.windowDays}&nbsp;days, not conversion IPs (those are AdBreak&apos;s servers). Network
        conversion rate: <b className="font-semibold text-[#0F1222]">{pct(data.networkCr)}</b>.
      </p>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)]">
        <Panel
          title="Publishers"
          bodyClassName="px-0 pb-0"
          action={
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F1222]/40" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search publisher" className="h-9 w-[180px] pl-9" />
              </div>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                aria-label="Risk level"
                className="h-9 rounded-lg border border-[#DFE2EA] bg-white px-2.5 text-[13.5px] outline-none focus:border-[#4C2EE6]"
              >
                <option value="all">All levels</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          }
        >
          <label className="flex items-center gap-2 border-t border-[#EEF0F4] px-5 py-2.5 text-[12.5px] text-[#5F6479]">
            <input type="checkbox" checked={withTraffic} onChange={(e) => setWithTraffic(e.target.checked)} className="accent-[#4C2EE6]" />
            Only publishers with traffic in the last {data.windowDays} days
          </label>
          <div className="max-h-[640px] divide-y divide-[#EEF0F4] overflow-y-auto border-t border-[#EEF0F4]">
            {profiles.map((p) => (
              <button
                key={p.affiliateId}
                type="button"
                onClick={() => setSelectedId(p.affiliateId)}
                className={cn("flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-[#F9FAFB]", selectedId === p.affiliateId && "bg-[#F2F0FF]")}
              >
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", LEVEL[p.risk.level].dot)}>
                  <ShieldAlert className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-[#0F1222]">{p.name}</span>
                  <span className="block truncate text-[12px] text-[#5F6479]">
                    {p.metrics.clicks.toLocaleString("en-US")} clicks · {p.metrics.conversions} conversions · {formatMoney(p.metrics.earnings)}
                  </span>
                </span>
                <span className="text-right">
                  <Badge variant="outline" className={LEVEL[p.risk.level].chip}>
                    {p.risk.level} · {p.risk.score}
                  </Badge>
                  <span className="mt-1 block text-[11.5px] capitalize text-[#8A8FA3]">{p.review.status.replace("_", " ")}</span>
                </span>
              </button>
            ))}
            {profiles.length === 0 && <p className="p-8 text-center text-[13.5px] text-[#5F6479]">No publishers match these filters.</p>}
          </div>
        </Panel>

        <Panel title={selected ? selected.name : "Select a publisher"} description={selected?.email}>
          {selected ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={LEVEL[selected.risk.level].chip}>
                  {selected.risk.level} risk · {selected.risk.score}/100
                </Badge>
                <span className="text-[12.5px] text-[#5F6479]">Account {selected.accountAgeDays === 1 ? "1 day" : `${selected.accountAgeDays} days`} old</span>
                <Button asChild variant="ghost" size="sm" className="ml-auto h-8">
                  <Link href={`/dashboard/affiliates/${selected.affiliateId}`}>
                    Publisher <ArrowRight />
                  </Link>
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Metric
                  label="Click IP spread"
                  value={selected.metrics.clicks ? pct(selected.metrics.uniqueIps / selected.metrics.clicks) : "—"}
                  detail={`${selected.metrics.uniqueIps} IP${selected.metrics.uniqueIps === 1 ? "" : "s"} · top IP ${pct(selected.metrics.topIpShare)}`}
                  flagged={flagged("ip_spread")}
                />
                <Metric
                  label="Time to convert"
                  value={formatSeconds(selected.metrics.medianSeconds)}
                  detail={`${pct(selected.metrics.fastShare)} within ${FAST_SECONDS}s`}
                  flagged={flagged("speed")}
                />
                <Metric label="Conversion rate" value={pct(selected.metrics.cr)} detail={`Network ${pct(data.networkCr)}`} flagged={flagged("cr")} />
                <Metric
                  label="Reversed by AdBreak"
                  value={`${selected.metrics.reversed}`}
                  detail={`of ${selected.metrics.approved + selected.metrics.reversed} settled · ${selected.metrics.rejected} rejected`}
                  flagged={flagged("reversals") || flagged("rejections")}
                />
              </div>

              <div className="space-y-2">
                {selected.risk.signals.length ? (
                  selected.risk.signals.map((s) => (
                    <div key={s.key} className="rounded-xl bg-[#F7F8FA] p-3 ring-1 ring-[#0F1222]/[0.05]">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className={cn("h-4 w-4", s.severity === "high" ? "text-red-600" : "text-amber-600")} />
                        <p className="text-[13.5px] font-semibold text-[#0F1222]">{s.label}</p>
                        <span className="ml-auto text-[12px] font-semibold text-[#5F6479]">+{s.points}</span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-[#5F6479]">{s.detail}</p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl bg-emerald-50 p-3 text-[13.5px] text-emerald-800">
                    {selected.metrics.clicks || selected.metrics.conversions ? "Nothing unusual in the last 30 days." : "No traffic in the last 30 days."}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => mutateStatus(selected, "investigating")} disabled={isPending}>
                  <Clock3 /> Investigate
                </Button>
                <Button size="sm" variant="outline" onClick={() => mutateStatus(selected, "cleared")} disabled={isPending}>
                  <CheckCircle2 /> Clear
                </Button>
                <Button size="sm" variant="destructive" onClick={() => mutateStatus(selected, "flagged")} disabled={isPending}>
                  Flag
                </Button>
                <span className="self-center text-[12px] capitalize text-[#8A8FA3]">Now: {selected.review.status.replace("_", " ")}</span>
              </div>

              {selected.review.notes.length > 0 && (
                <ul className="space-y-1.5">
                  {selected.review.notes.map((nt) => (
                    <li key={nt.id} className="rounded-lg border border-[#EEF0F4] px-3 py-2 text-[12.5px]">
                      <span className="text-[#0F1222]">{nt.message}</span>
                      <span className="mt-0.5 block text-[11.5px] text-[#8A8FA3]">
                        {nt.author} · {new Date(nt.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-2">
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an investigation note…" />
                <Button variant="outline" size="sm" onClick={saveNote} disabled={isPending || !note.trim()}>
                  Save note
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-[13.5px] text-[#5F6479]">Choose a publisher to see their signals.</p>
          )}
        </Panel>
      </div>
    </div>
  )
}
