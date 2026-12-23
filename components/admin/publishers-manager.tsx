"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { CheckCircle, ChevronRight, Clock, Download, Globe, Loader2, RefreshCw, Search, UserPlus, Users, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Panel, Shimmer, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { LocalTime, formatLocal } from "@/components/shared/local-time"
import { cn } from "@/lib/utils"
import { trafficLabel } from "@/lib/publisher/account-options"
import { Checkbox } from "@/components/ui/checkbox"
import { PublisherOpsMenu, TagPills, type OpsPerms } from "@/components/admin/publisher-ops"
import { setPayoutHoldAction } from "@/app/actions/payouts-admin"
import { setPublisherStatus as setStatusAction } from "@/app/actions/admin-console"

interface Publisher {
  id: number
  userId: string
  visibleAffId: string
  name: string
  email: string
  company: string | null
  website: string | null
  country?: string | null
  status: string
  totalEarnings: string
  totalConversions: number
  createdAt: string
  balance?: string
  hold?: boolean
  tags?: string[]
  level?: { key: string; name: string; index: number; pinned: boolean }
  referrals?: number
  referredBy?: string | null
  trafficSources?: string[]
  earnings30?: string
  clicks30?: number
  conversions30?: number
  reversed30?: number
  rejected30?: number
  lastActive?: string | null
}

type SortKey = "earnings" | "earnings30" | "conversions30" | "reversal" | "balance" | "joined" | "active"
const SORTS: { key: SortKey; label: string }[] = [
  { key: "earnings", label: "Most earned" },
  { key: "earnings30", label: "Most earned, 30 days" },
  { key: "conversions30", label: "Most conversions, 30 days" },
  { key: "reversal", label: "Highest reversal rate" },
  { key: "balance", label: "Highest balance" },
  { key: "active", label: "Recently active" },
  { key: "joined", label: "Newest" },
]

/** Reversed share of last-30-day conversions, 0–1 (null with too few to say). */
const reversalRate = (p: Publisher) => {
  const total = (p.conversions30 ?? 0) + (p.reversed30 ?? 0)
  return total >= 5 ? (p.reversed30 ?? 0) / total : null
}
const daysSince = (iso?: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null)
const activeLabel = (iso?: string | null) => {
  const d = daysSince(iso)
  return d === null ? "Never" : d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`
}
const flag = (c?: string | null) => (c && /^[a-z]{2}$/i.test(c) ? c.toUpperCase().replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0))) : "")
const sourceLabel = trafficLabel

const LEVEL_DOT = ["#8A94A8", "#C77B3E", "#9AA5B8", "#D9A21B", "#6F52FF", "#0EA5A0", "#D6336C", "#7C5CFF"]

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
]

const STATUS_BADGE: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  active: "success",
  pending: "warning",
  rejected: "destructive",
  suspended: "destructive",
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B6CFF] to-[#8B6CFF] text-[14px] font-semibold text-white">
      {(name || "?").charAt(0).toUpperCase()}
    </span>
  )
}

export function PublishersManager({ initialStatus = "", perms }: { initialStatus?: string; perms: OpsPerms }) {
  const [publishers, setPublishers] = useState<Publisher[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [tagFilter, setTagFilter] = useState("")
  const [levelFilter, setLevelFilter] = useState("")
  const [bulkBusy, setBulkBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [processing, setProcessing] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(initialStatus)
  const [countryFilter, setCountryFilter] = useState("")
  const [sourceFilter, setSourceFilter] = useState("")
  const [activity, setActivity] = useState("")
  const [sortKey, setSortKey] = useState<SortKey>("earnings")

  async function fetchData(quiet = false) {
    if (quiet) setRefreshing(true)
    try {
      const res = await fetch("/api/admin/affiliates", { cache: "no-store" })
      const data = await res.json()
      setPublishers(data.affiliates || [])
    } catch {
      toast.error("Couldn't load publishers")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const stats = useMemo(() => {
    const by = (s: string) => publishers.filter((p) => p.status === s).length
    return { total: publishers.length, active: by("active"), pending: by("pending"), blocked: by("rejected") + by("suspended") }
  }, [publishers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = publishers.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        String(p.visibleAffId || "").toLowerCase().includes(q) ||
        (p.company || "").toLowerCase().includes(q)
      const matchesTag = !tagFilter || (tagFilter === "__hold" ? p.hold : (p.tags ?? []).includes(tagFilter))
      const matchesLevel =
        !levelFilter || (levelFilter === "__referred" ? !!p.referredBy : levelFilter === "__referrers" ? (p.referrals ?? 0) > 0 : p.level?.key === levelFilter)
      const matchesCountry = !countryFilter || (countryFilter === "__none" ? !p.country : (p.country || "").toUpperCase() === countryFilter)
      const matchesSource = !sourceFilter || (p.trafficSources ?? []).includes(sourceFilter)
      const idle = daysSince(p.lastActive)
      const rate = reversalRate(p)
      const matchesActivity =
        !activity ||
        (activity === "active7" && idle !== null && idle <= 7) ||
        (activity === "idle30" && (idle === null || idle > 30)) ||
        (activity === "balance" && Number(p.balance ?? 0) >= 50) ||
        (activity === "reversals" && rate !== null && rate >= 0.1) ||
        (activity === "noconv" && (p.clicks30 ?? 0) >= 100 && (p.conversions30 ?? 0) === 0)
      return matchesSearch && matchesTag && matchesLevel && matchesCountry && matchesSource && matchesActivity && (!status || p.status === status)
    })
    const val = (p: Publisher): number => {
      switch (sortKey) {
        case "earnings30":
          return Number(p.earnings30 ?? 0)
        case "conversions30":
          return p.conversions30 ?? 0
        case "reversal":
          return reversalRate(p) ?? -1
        case "balance":
          return Number(p.balance ?? 0)
        case "joined":
          return new Date(p.createdAt).getTime()
        case "active":
          return p.lastActive ? new Date(p.lastActive).getTime() : 0
        default:
          return Number(p.totalEarnings || 0)
      }
    }
    return [...list].sort((a, b) => val(b) - val(a))
  }, [publishers, search, status, tagFilter, levelFilter, countryFilter, sourceFilter, activity, sortKey])

  const countryOptions = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of publishers) if (p.country) m.set(p.country.toUpperCase(), (m.get(p.country.toUpperCase()) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1])
  }, [publishers])
  const sourceOptions = useMemo(() => [...new Set(publishers.flatMap((p) => p.trafficSources ?? []))].sort(), [publishers])
  const moreFilters = Boolean(countryFilter || sourceFilter || activity || sortKey !== "earnings")

  const levelOptions = useMemo(() => {
    const seen = new Map<string, { key: string; name: string; index: number }>()
    for (const p of publishers) if (p.level && !seen.has(p.level.key)) seen.set(p.level.key, p.level)
    return [...seen.values()].sort((a, b) => a.index - b.index)
  }, [publishers])

  const allTags = useMemo(() => [...new Set(publishers.flatMap((p) => p.tags ?? []))].sort(), [publishers])
  const picked = filtered.filter((p) => selected.has(p.id))

  async function bulk(kind: "approve" | "suspend" | "hold") {
    if (!picked.length) return
    const reason = kind === "hold" ? prompt(`Reason for holding payouts of ${picked.length} publisher(s)? They see it.`) ?? null : ""
    if (kind === "hold" && reason === null) return
    if (kind === "suspend" && !confirm(`Suspend ${picked.length} publisher(s)?`)) return
    setBulkBusy(true)
    let ok = 0
    for (const p of picked) {
      try {
        const res =
          kind === "hold"
            ? await setPayoutHoldAction(p.id, true, reason || "")
            : await setStatusAction(p.id, kind === "approve" ? "active" : "suspended")
        if (!("error" in res)) ok++
      } catch {
        /* keep going */
      }
    }
    setBulkBusy(false)
    toast.success(`${ok} of ${picked.length} updated`)
    setSelected(new Set())
    fetchData(true)
  }

  const pendingList = publishers.filter((p) => p.status === "pending")

  async function setPublisherStatus(pub: Publisher, action: "approve" | "reject") {
    setProcessing(pub.id)
    try {
      const res = await fetch(`/api/admin/affiliates/${pub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      if (!res.ok) throw new Error()
      toast.success(action === "approve" ? `${pub.name} approved` : `${pub.name} rejected`)
      // update in place so the list doesn't jump while it reloads
      setPublishers((list) => list.map((p) => (p.id === pub.id ? { ...p, status: action === "approve" ? "active" : "rejected" } : p)))
      fetchData(true)
    } catch {
      toast.error("That didn't work. Please try again.")
    } finally {
      setProcessing(null)
    }
  }

  function exportCsv() {
    const header = ["ID", "Name", "Email", "Company", "Website", "Country", "Traffic", "Status", "Level", "Earnings", "Conversions", "Earnings 30d", "Clicks 30d", "Conversions 30d", "Reversed 30d", "Balance", "Payouts held", "Last active", "Joined"]
    const rows = filtered.map((p) => [
      p.visibleAffId || p.id,
      p.name,
      p.email,
      p.company || "",
      p.website || "",
      p.country || "",
      (p.trafficSources ?? []).map(sourceLabel).join(" "),
      p.status,
      p.level?.name ?? "",
      parseFloat(p.totalEarnings || "0").toFixed(2),
      p.totalConversions || 0,
      parseFloat(p.earnings30 || "0").toFixed(2),
      p.clicks30 ?? 0,
      p.conversions30 ?? 0,
      p.reversed30 ?? 0,
      parseFloat(p.balance || "0").toFixed(2),
      p.hold ? "yes" : "",
      p.lastActive ? formatLocal(p.lastActive, "date") : "",
      formatLocal(p.createdAt, "date"),
    ])
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `publishers-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="space-y-5" aria-busy="true">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl bg-[#0C0C12] p-5 ring-1 ring-white/[0.09]">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="mt-4 h-7 w-16" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-2xl bg-[#0C0C12] p-6 ring-1 ring-white/[0.09]">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Shimmer className="h-10 w-10 rounded-xl" />
              <Shimmer className="h-4 flex-1" />
              <Shimmer className="h-8 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const pendingRows = (list: Publisher[]) =>
    list.length === 0 ? (
      <EmptyState icon={CheckCircle} title="You're all caught up" description="New applications will show up here." className="py-8" />
    ) : (
        <ul className="divide-y divide-white/[0.05]">
          {list.map((pub) => (
            <li key={pub.id} className="flex flex-col gap-3 rounded-2xl px-2.5 py-3.5 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={pub.name} />
                <div className="min-w-0">
                  <Link href={`/dashboard/affiliates/${pub.id}`} className="block truncate text-[14.5px] font-semibold hover:underline">
                    {pub.name}
                  </Link>
                  <p className="truncate text-[12.5px] text-[#A3A1B5]">
                    {pub.email}
                    {pub.company ? ` · ${pub.company}` : ""}
                  </p>
                  {pub.website && (
                    <a href={pub.website} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#B9A9FF] hover:underline">
                      <Globe className="h-3 w-3" /> {pub.website.replace(/^https?:\/\//, "")}
                    </a>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-2 pl-[52px] sm:pl-0">
                <Button size="sm" onClick={() => setPublisherStatus(pub, "approve")} disabled={processing === pub.id} className="bg-emerald-600 shadow-none hover:bg-emerald-500">
                  {processing === pub.id ? <Loader2 className="animate-spin" /> : <CheckCircle />} Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => setPublisherStatus(pub, "reject")} disabled={processing === pub.id} className="text-[#FF8A80]">
                  <XCircle /> Reject
                </Button>
              </div>
            </li>
          ))}
        </ul>
    )

  const approvalQueue = (
    <Panel
      title={`Waiting for approval (${pendingList.length})`}
      description="New publishers can't use the portal until you approve them."
      icon={UserPlus}
      bodyClassName="px-2.5 sm:px-3"
    >
      {pendingRows(pendingList)}
    </Panel>
  )

  return (
    <div className="space-y-5">
      <StatGrid>
        <StatTile icon={Users} label="Publishers" value={stats.total} hint="All accounts" />
        <StatTile icon={CheckCircle} tone="green" label="Active" value={stats.active} hint="Can earn right now" />
        <StatTile icon={Clock} tone="amber" label="Pending" value={stats.pending} hint="Waiting for you" />
        <StatTile icon={XCircle} tone="rose" label="Blocked" value={stats.blocked} hint="Rejected or suspended" />
      </StatGrid>

      {pendingList.length > 0 && status !== "pending" && approvalQueue}

      <section className="overflow-hidden rounded-2xl bg-[#0C0C12] ring-1 ring-white/[0.09] shadow-[0_18px_40px_-34px_rgba(28,20,66,0.35)]">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-3 sm:p-4 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {STATUS_TABS.map((t) => (
              <button
                key={t.value || "all"}
                type="button"
                onClick={() => setStatus(t.value)}
                aria-pressed={status === t.value}
                className={cn(
                  "inline-flex h-10 shrink-0 select-none items-center rounded-full px-4 text-[13.5px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-95",
                  status === t.value ? "bg-[#8B6CFF] text-white" : "bg-white/[0.05] text-[#CFCDE0] hover:bg-white/[0.09]",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2 empty:hidden">
            {levelOptions.length > 0 && (
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-full border border-white/[0.1] bg-[#0C0C12] px-3 text-[13px] font-medium text-[#CFCDE0] lg:flex-none"
                aria-label="Filter by level or referrals"
              >
                <option value="">All levels</option>
                {levelOptions.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.name}
                  </option>
                ))}
                {publishers.some((p) => p.referredBy) && <option value="__referred">Joined by invite</option>}
                {publishers.some((p) => (p.referrals ?? 0) > 0) && <option value="__referrers">Invited others</option>}
              </select>
            )}
          {(allTags.length > 0 || publishers.some((p) => p.hold)) && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-full border border-white/[0.1] bg-[#0C0C12] px-3 text-[13px] font-medium text-[#CFCDE0] lg:flex-none"
              aria-label="Filter by tag"
            >
              <option value="">All tags</option>
              {publishers.some((p) => p.hold) && <option value="__hold">Payouts on hold</option>}
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
          </div>
          <div className="flex flex-1 gap-2 lg:min-w-[400px]">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3A1B5]" />
              <Input placeholder="Search name, email, company or ID" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" aria-label="Search publishers" />
            </div>
            <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" onClick={() => fetchData(true)} aria-label="Refresh">
              <RefreshCw className={refreshing ? "animate-spin" : ""} />
            </Button>
            <Button variant="outline" className="h-11 shrink-0" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download /> <span className="hidden sm:inline">Export</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-white/[0.02] px-3 py-2.5 sm:px-4">
          <span className="text-[12.5px] font-medium text-[#A3A1B5]">Filter</span>
          {[
            {
              label: "Country",
              value: countryFilter,
              set: setCountryFilter,
              options: [["", "All countries"], ...countryOptions.map(([c, n]) => [c, `${flag(c)} ${c} (${n})`]), ["__none", "No country"]],
            },
            { label: "Traffic", value: sourceFilter, set: setSourceFilter, options: [["", "All traffic"], ...sourceOptions.map((t) => [t, sourceLabel(t)])] },
            {
              label: "Activity",
              value: activity,
              set: setActivity,
              options: [
                ["", "Any activity"],
                ["active7", "Active in the last 7 days"],
                ["idle30", "No activity for 30+ days"],
                ["balance", "Balance $50 or more"],
                ["reversals", "Reversals 10%+ (30 days)"],
                ["noconv", "Clicks but no conversions"],
              ],
            },
          ].map((f) => (
            <select
              key={f.label}
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
              aria-label={f.label}
              className={cn("h-8 rounded-full border bg-[#0C0C12] px-3 text-[12.5px] font-medium", f.value ? "border-[#8B6CFF] text-[#CBC0FF]" : "border-white/[0.1] text-[#CFCDE0]")}
            >
              {f.options.map(([v, l]) => (
                <option key={v || "all"} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ))}
          <span className="ml-auto flex items-center gap-2">
            <span className="text-[12.5px] text-[#A3A1B5]">Sort</span>
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} aria-label="Sort" className="h-8 rounded-full border border-white/[0.1] bg-[#0C0C12] px-3 text-[12.5px] font-medium text-[#CFCDE0]">
              {SORTS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
            <span className="text-[12.5px] tabular-nums text-[#8A889C]">{filtered.length} shown</span>
            {moreFilters && (
              <button
                type="button"
                onClick={() => {
                  setCountryFilter("")
                  setSourceFilter("")
                  setActivity("")
                  setSortKey("earnings")
                }}
                className="text-[12.5px] font-medium text-[#B9A9FF] hover:underline"
              >
                Reset
              </button>
            )}
          </span>
        </div>

        {picked.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-[#8B6CFF]/[0.08] px-4 py-2.5">
            <span className="text-[13px] font-semibold text-[#CBC0FF]">{picked.length} selected</span>
            {perms.manage && picked.some((p) => p.status === "pending") && (
              <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulk("approve")}>
                Approve
              </Button>
            )}
            {perms.manage && (
              <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulk("suspend")}>
                Suspend
              </Button>
            )}
            {perms.hold && (
              <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => bulk("hold")}>
                Hold payouts
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            {bulkBusy && <Loader2 className="h-4 w-4 animate-spin text-[#B9A9FF]" />}
          </div>
        )}

        {status === "pending" ? (
          <div className="px-2.5 sm:px-3">{pendingRows(filtered)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Users} title="No publishers found" description="Try another search or status." />
        ) : (
          <>
            <ul className="divide-y divide-white/[0.05] md:hidden">
              {filtered.map((pub) => (
                <li key={pub.id}>
                  <Link href={`/dashboard/affiliates/${pub.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-white/[0.03]">
                    <Avatar name={pub.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold">{pub.name}</p>
                      <p className="truncate text-[12.5px] text-[#A3A1B5]">
                        #{pub.visibleAffId || pub.id} · ${parseFloat(pub.totalEarnings || "0").toFixed(2)} · {pub.totalConversions || 0} conv.
                      </p>
                    </div>
                    <Badge variant={STATUS_BADGE[pub.status] || "secondary"} className="capitalize">
                      {pub.status}
                    </Badge>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#A3A1B5]" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block" style={{ ["--table-edge" as string]: "1.25rem" }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <Checkbox
                        checked={filtered.length > 0 && filtered.every((p) => selected.has(p.id))}
                        onCheckedChange={(v) => setSelected(v ? new Set(filtered.map((p) => p.id)) : new Set())}
                        aria-label="Select all"
                      />
                    </TableHead>
                    <TableHead>Publisher</TableHead>
                    <TableHead>Country & traffic</TableHead>
                    <TableHead>Last 30 days</TableHead>
                    <TableHead>All time</TableHead>
                    <TableHead>Reversals</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last active</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((pub) => (
                    <TableRow key={pub.id} className={cn(selected.has(pub.id) && "bg-[#8B6CFF]/[0.08]")}>
                      <TableCell>
                        <Checkbox
                          checked={selected.has(pub.id)}
                          onCheckedChange={() =>
                            setSelected((s) => {
                              const n = new Set(s)
                              if (n.has(pub.id)) n.delete(pub.id)
                              else n.add(pub.id)
                              return n
                            })
                          }
                          aria-label={`Select ${pub.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Link href={`/dashboard/affiliates/${pub.id}`} className="group flex items-center gap-3">
                          <Avatar name={pub.name} />
                          <span className="min-w-0">
                            <span className="flex max-w-[260px] items-center gap-1.5">
                              <span className="truncate font-semibold text-[#ECEBF5] group-hover:underline">{pub.name}</span>
                              {pub.level && pub.level.index > 0 && (
                                <span
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#8B6CFF]/[0.12] px-1.5 py-0.5 text-[11px] font-semibold text-[#CFCDE0]"
                                  title={pub.level.pinned ? "Level pinned by an admin" : "Level from monthly earnings"}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_DOT[Math.min(pub.level.index, LEVEL_DOT.length - 1)] }} />
                                  {pub.level.name}
                                </span>
                              )}
                            </span>
                            <span className="block max-w-[220px] truncate text-[12.5px] text-[#A3A1B5]">
                              #{pub.visibleAffId || pub.id} · {pub.email}
                            </span>
                            {(pub.tags?.length || pub.hold || pub.referredBy || (pub.referrals ?? 0) > 0) && (
                              <span className="mt-1 flex flex-wrap gap-1">
                                {pub.hold && <span className="rounded-md bg-[#FFC857]/[0.12] px-1.5 py-0.5 text-[11px] font-semibold text-[#FFC857]">payouts held</span>}
                                {pub.referredBy && <span className="rounded-md bg-[#4BE3B0]/[0.12] px-1.5 py-0.5 text-[11px] font-semibold text-[#4BE3B0]">invited by {pub.referredBy}</span>}
                                {(pub.referrals ?? 0) > 0 && (
                                  <span className="rounded-md bg-[#6CCBFF]/[0.1] px-1.5 py-0.5 text-[11px] font-semibold text-[#8FB4FF]">invited {pub.referrals}</span>
                                )}
                                <TagPills tags={pub.tags} />
                              </span>
                            )}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[180px] text-[13px] text-[#CFCDE0]">
                        <span className="flex items-center gap-1.5">
                          {pub.country ? (
                            <>
                              <span aria-hidden="true">{flag(pub.country)}</span>
                              {pub.country.toUpperCase()}
                            </>
                          ) : (
                            "—"
                          )}
                          {pub.website && (
                            <a href={pub.website} target="_blank" rel="noopener noreferrer" className="inline-flex text-[#B9A9FF]" aria-label="Website">
                              <Globe className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </span>
                        {(pub.trafficSources?.length ?? 0) > 0 && (
                          <span className="mt-0.5 block truncate text-[11.5px] text-[#A3A1B5]">{(pub.trafficSources ?? []).map(sourceLabel).join(", ")}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-[13px]">
                        <span className="font-semibold tabular-nums">${parseFloat(pub.earnings30 || "0").toFixed(2)}</span>
                        <span className="block text-[11.5px] tabular-nums text-[#A3A1B5]">
                          {(pub.conversions30 ?? 0).toLocaleString("en-US")} conv · {(pub.clicks30 ?? 0).toLocaleString("en-US")} clicks
                        </span>
                      </TableCell>
                      <TableCell className="text-[13px]">
                        <span className="font-semibold tabular-nums">${parseFloat(pub.totalEarnings || "0").toFixed(2)}</span>
                        <span className="block text-[11.5px] tabular-nums text-[#A3A1B5]">{(pub.totalConversions || 0).toLocaleString("en-US")} conversions</span>
                      </TableCell>
                      <TableCell className="text-[13px] tabular-nums">
                        {(() => {
                          const r = reversalRate(pub)
                          if (r === null) return <span className="text-[#A3A1B5]">—</span>
                          return (
                            <Link href={`/dashboard/reversals?dim=publisher`} className={cn("font-semibold", r >= 0.2 ? "text-[#FF8A80]" : r >= 0.1 ? "text-[#FFC857]" : "text-[#4BE3B0]")}>
                              {(r * 100).toFixed(1)}%
                              <span className="block text-[11.5px] font-normal text-[#A3A1B5]">{pub.reversed30} reversed</span>
                            </Link>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-[13px] font-medium tabular-nums">
                        ${parseFloat(pub.balance || "0").toFixed(2)}
                        {pub.hold && <span className="block text-[11.5px] font-normal text-[#FFC857]">on hold</span>}
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_BADGE[pub.status] || "secondary"} className="capitalize">
                          {pub.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13px] text-[#CFCDE0]">
                        {activeLabel(pub.lastActive)}
                        <span className="block text-[11.5px] text-[#A3A1B5]">
                          joined <LocalTime value={pub.createdAt} />
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          {pub.status === "pending" && (
                            <>
                              <Button size="icon-sm" variant="outline" onClick={() => setPublisherStatus(pub, "approve")} disabled={processing === pub.id} className="text-[#4BE3B0]" aria-label={`Approve ${pub.name}`}>
                                <CheckCircle />
                              </Button>
                              <Button size="icon-sm" variant="outline" onClick={() => setPublisherStatus(pub, "reject")} disabled={processing === pub.id} className="text-[#FF8A80]" aria-label={`Reject ${pub.name}`}>
                                <XCircle />
                              </Button>
                            </>
                          )}
                          <PublisherOpsMenu
                            pub={{ id: pub.id, userId: pub.userId, name: pub.name, email: pub.email, status: pub.status, balance: Number(pub.balance ?? 0), hold: pub.hold, tags: pub.tags }}
                            perms={perms}
                            onChanged={() => fetchData(true)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
