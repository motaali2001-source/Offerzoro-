"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  CheckCircle,
  ChevronRight,
  Clock,
  Download,
  Globe,
  Loader2,
  LogIn,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Panel, Shimmer, StatGrid, StatTile } from "@/components/shared/ui-kit"
import { LocalTime, formatLocal } from "@/components/shared/local-time"
import { admin } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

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
}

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
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CFF] to-[#4C3BD9] text-[14px] font-semibold text-white">
      {(name || "?").charAt(0).toUpperCase()}
    </span>
  )
}

export function PublishersManager({ view = "all" }: { view?: "all" | "pending" }) {
  const [publishers, setPublishers] = useState<Publisher[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [processing, setProcessing] = useState<number | null>(null)
  const [impersonating, setImpersonating] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")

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
    return publishers.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        String(p.visibleAffId || "").toLowerCase().includes(q) ||
        (p.company || "").toLowerCase().includes(q)
      return matchesSearch && (!status || p.status === status)
    })
  }, [publishers, search, status])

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

  async function handleImpersonate(pub: Publisher) {
    if (!pub.userId) {
      toast.error("This publisher has no login account to sign in as.")
      return
    }
    setImpersonating(pub.id)
    try {
      const { error } = await admin.impersonateUser({ userId: pub.userId })
      if (error) {
        toast.error(error.message || "Couldn't sign in as this publisher.")
        setImpersonating(null)
        return
      }
      window.location.href = "/publisher"
    } catch {
      toast.error("Couldn't sign in as this publisher.")
      setImpersonating(null)
    }
  }

  function exportCsv() {
    const header = ["ID", "Name", "Email", "Company", "Website", "Status", "Earnings", "Conversions", "Joined"]
    const rows = filtered.map((p) => [
      p.visibleAffId || p.id,
      p.name,
      p.email,
      p.company || "",
      p.website || "",
      p.status,
      parseFloat(p.totalEarnings || "0").toFixed(2),
      p.totalConversions || 0,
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
            <div key={i} className="rounded-[22px] bg-white p-5 ring-1 ring-[#0B0A1F]/[0.06]">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="mt-4 h-7 w-16" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-[24px] bg-white p-6 ring-1 ring-[#0B0A1F]/[0.06]">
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

  const approvalQueue = (
    <Panel
      title={`Waiting for approval (${pendingList.length})`}
      description="New publishers can't use the portal until you approve them."
      icon={UserPlus}
      bodyClassName="px-2.5 sm:px-3"
    >
      {pendingList.length === 0 ? (
        <EmptyState icon={CheckCircle} title="You're all caught up" description="New applications will show up here." className="py-8" />
      ) : (
        <ul className="divide-y divide-[#0B0A1F]/[0.05]">
          {pendingList.map((pub) => (
            <li key={pub.id} className="flex flex-col gap-3 rounded-2xl px-2.5 py-3.5 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={pub.name} />
                <div className="min-w-0">
                  <Link href={`/dashboard/affiliates/${pub.id}`} className="block truncate text-[14.5px] font-semibold hover:underline">
                    {pub.name}
                  </Link>
                  <p className="truncate text-[12.5px] text-[#6B6A80]">
                    {pub.email}
                    {pub.company ? ` · ${pub.company}` : ""}
                  </p>
                  {pub.website && (
                    <a href={pub.website} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#5B4BF0] hover:underline">
                      <Globe className="h-3 w-3" /> {pub.website.replace(/^https?:\/\//, "")}
                    </a>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-2 pl-[52px] sm:pl-0">
                <Button size="sm" onClick={() => setPublisherStatus(pub, "approve")} disabled={processing === pub.id} className="bg-emerald-600 shadow-none hover:bg-emerald-500">
                  {processing === pub.id ? <Loader2 className="animate-spin" /> : <CheckCircle />} Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => setPublisherStatus(pub, "reject")} disabled={processing === pub.id} className="text-rose-600">
                  <XCircle /> Reject
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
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

      {(view === "pending" || pendingList.length > 0) && approvalQueue}

      {view === "pending" ? (
        <div className="flex justify-center">
          <Button asChild variant="outline">
            <Link href="/dashboard/affiliates">
              See all publishers <ChevronRight />
            </Link>
          </Button>
        </div>
      ) : (
      <section className="overflow-hidden rounded-[24px] bg-white ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_18px_40px_-34px_rgba(11,10,31,0.35)]">
        <div className="flex flex-col gap-3 border-b border-[#0B0A1F]/[0.06] p-3 sm:p-4 lg:flex-row lg:items-center">
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {STATUS_TABS.map((t) => (
              <button
                key={t.value || "all"}
                type="button"
                onClick={() => setStatus(t.value)}
                aria-pressed={status === t.value}
                className={cn(
                  "inline-flex h-10 shrink-0 select-none items-center rounded-full px-4 text-[13.5px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-95",
                  status === t.value ? "bg-[#0B0A1F] text-white" : "bg-[#0B0A1F]/[0.05] text-[#0B0A1F]/65 hover:bg-[#0B0A1F]/[0.09]",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B0A1F]/40" />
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

        {filtered.length === 0 ? (
          <EmptyState icon={Users} title="No publishers found" description="Try another search or status." />
        ) : (
          <>
            <ul className="divide-y divide-[#0B0A1F]/[0.05] md:hidden">
              {filtered.map((pub) => (
                <li key={pub.id}>
                  <Link href={`/dashboard/affiliates/${pub.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-[#F7F6FC]">
                    <Avatar name={pub.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold">{pub.name}</p>
                      <p className="truncate text-[12.5px] text-[#6B6A80]">
                        #{pub.visibleAffId || pub.id} · ${parseFloat(pub.totalEarnings || "0").toFixed(2)} · {pub.totalConversions || 0} conv.
                      </p>
                    </div>
                    <Badge variant={STATUS_BADGE[pub.status] || "secondary"} className="capitalize">
                      {pub.status}
                    </Badge>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#0B0A1F]/30" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block" style={{ ["--table-edge" as string]: "1.25rem" }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Publisher</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Earnings</TableHead>
                    <TableHead>Conversions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((pub) => (
                    <TableRow key={pub.id}>
                      <TableCell>
                        <Link href={`/dashboard/affiliates/${pub.id}`} className="group flex items-center gap-3">
                          <Avatar name={pub.name} />
                          <span className="min-w-0">
                            <span className="block max-w-[220px] truncate font-semibold text-[#0B0A1F] group-hover:underline">{pub.name}</span>
                            <span className="block max-w-[220px] truncate text-[12.5px] text-[#6B6A80]">
                              #{pub.visibleAffId || pub.id} · {pub.email}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[180px] truncate text-[#0B0A1F]/70">
                        {pub.company || "—"}
                        {pub.website && (
                          <a href={pub.website} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex text-[#5B4BF0]" aria-label="Website">
                            <Globe className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">${parseFloat(pub.totalEarnings || "0").toFixed(2)}</TableCell>
                      <TableCell>{(pub.totalConversions || 0).toLocaleString("en-US")}</TableCell>
                      <TableCell>
                        <Badge variant={STATUS_BADGE[pub.status] || "secondary"} className="capitalize">
                          {pub.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13px] text-[#0B0A1F]/60">
                        <LocalTime value={pub.createdAt} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          {pub.status === "pending" && (
                            <>
                              <Button size="icon-sm" variant="outline" onClick={() => setPublisherStatus(pub, "approve")} disabled={processing === pub.id} className="text-emerald-600" aria-label={`Approve ${pub.name}`}>
                                <CheckCircle />
                              </Button>
                              <Button size="icon-sm" variant="outline" onClick={() => setPublisherStatus(pub, "reject")} disabled={processing === pub.id} className="text-rose-600" aria-label={`Reject ${pub.name}`}>
                                <XCircle />
                              </Button>
                            </>
                          )}
                          <Button size="sm" variant="outline" onClick={() => handleImpersonate(pub)} disabled={impersonating === pub.id || !pub.userId} title="Sign in as this publisher">
                            {impersonating === pub.id ? <Loader2 className="animate-spin" /> : <LogIn />}
                            Login as
                          </Button>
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
      )}
    </div>
  )
}
