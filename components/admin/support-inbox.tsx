"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  Inbox,
  Loader2,
  Lock,
  MessageSquarePlus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  UserCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { RoleChip } from "@/components/admin/team-manager"
import { adminAssignConversation, adminSendMessage, adminSetConversationStatus, adminStartChat, removeSavedReply, saveSavedReply } from "@/app/actions/support-admin"
import { TEAM_INFO, TEAMS, type Team } from "@/lib/ops/teams"
import { cn } from "@/lib/utils"

type Conv = {
  id: number
  affiliateId: number
  publisherName: string
  publisherEmail: string
  topic: string
  topicLabel: string
  subject: string
  status: "open" | "waiting" | "resolved"
  team: Team
  assignedTo: string | null
  assigneeName: string | null
  lastMessageAt: string
  lastMessageBy: string
  preview: string
  adminUnread: number
  createdAt: string
  firstResponseAt: string | null
  rating: number | null
}
type Msg = { id: number; sender: "publisher" | "admin" | "system"; senderName: string | null; publicName?: string | null; body: string; internal: boolean; createdAt: string }
type Agent = { userId: string; name: string; team: Team; online: boolean }
type Saved = { id: number; title: string; body: string }
type Ctx = {
  affiliateId: number
  name: string
  email: string
  status: string
  publisherId: string
  country: string | null
  joined: string
  chats: number
  balance: number
  nextPayout: { date: string; amount: number; ready: boolean; reason: string | null } | null
  method: string | null
  hold: boolean
  recent: { id: number; status: string; payout: number; offer: string; createdAt: string }[]
}

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return "now"
  if (m < 60) return `${m}m`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h`
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

const STATUS_PILL: Record<Conv["status"], string> = {
  open: "bg-[#FFC857]/[0.12] text-[#FFC857]",
  waiting: "bg-[#6CCBFF]/[0.12] text-[#6CCBFF]",
  resolved: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]",
}
const STATUS_LABEL: Record<Conv["status"], string> = { open: "Needs reply", waiting: "Answered", resolved: "Resolved" }

function NewChatDialog({ open, onOpenChange, presetPublisher, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; presetPublisher?: number | null; onCreated: (id: number) => void }) {
  const [pubs, setPubs] = useState<{ id: number; name: string; email: string }[]>([])
  const [q, setQ] = useState("")
  const [pick, setPick] = useState<number | null>(presetPublisher ?? null)
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [busy, start] = useTransition()
  useEffect(() => {
    if (!open) return
    fetch("/api/admin/affiliates")
      .then((r) => (r.ok ? r.json() : { affiliates: [] }))
      .then((d) => setPubs((d.affiliates ?? []).map((a: { id: number; name: string; email: string }) => ({ id: a.id, name: a.name, email: a.email }))))
      .catch(() => null)
  }, [open])
  useEffect(() => setPick(presetPublisher ?? null), [presetPublisher])
  const matches = pubs.filter((p) => !q.trim() || `${p.name} ${p.email} ${p.id}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8)
  const picked = pubs.find((p) => p.id === pick)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Message a publisher</DialogTitle>
          <DialogDescription>Starts a chat in their panel. They also get an email if they&apos;re not online.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {picked ? (
            <div className="flex items-center justify-between rounded-xl border border-white/[0.1] px-3 py-2">
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold">{picked.name}</span>
                <span className="block truncate text-[12px] text-[#A3A1B5]">{picked.email}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => setPick(null)}>
                Change
              </Button>
            </div>
          ) : (
            <div>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a publisher by name, email or ID" autoFocus />
              <ul className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-white/[0.08]">
                {matches.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPick(p.id)} className="w-full px-3 py-2 text-left hover:bg-white/[0.03]">
                      <span className="block text-[13.5px] font-medium">{p.name}</span>
                      <span className="block text-[12px] text-[#8A889C]">{p.email}</span>
                    </button>
                  </li>
                ))}
                {matches.length === 0 && <li className="px-3 py-3 text-[13px] text-[#8A889C]">No match</li>}
              </ul>
            </div>
          )}
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject, e.g. About your December payout" />
          <Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Your message" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy || !pick || body.trim().length < 2}
            onClick={() =>
              start(async () => {
                const res = await adminStartChat(pick!, subject, body)
                if ("error" in res) return void toast.error(res.error)
                toast.success("Message sent")
                setSubject("")
                setBody("")
                onOpenChange(false)
                onCreated(res.id)
              })
            }
          >
            {busy ? <Loader2 className="animate-spin" /> : <Send />} Send
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SavedRepliesDialog({ open, onOpenChange, saved, onChange }: { open: boolean; onOpenChange: (v: boolean) => void; saved: Saved[]; onChange: () => void }) {
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [busy, start] = useTransition()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Saved replies</DialogTitle>
          <DialogDescription>Answers the whole team can insert with one click. {"{name}"} becomes the publisher&apos;s first name.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-60 space-y-1.5 overflow-y-auto">
          {saved.map((s) => (
            <li key={s.id} className="flex items-start gap-2 rounded-xl border border-white/[0.08] px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold">{s.title}</span>
                <span className="line-clamp-2 text-[12.5px] text-[#A3A1B5]">{s.body}</span>
              </span>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Delete ${s.title}`}
                onClick={() =>
                  start(async () => {
                    const res = await removeSavedReply(s.id)
                    if ("error" in res) return void toast.error(res.error)
                    onChange()
                  })
                }
              >
                <Trash2 />
              </Button>
            </li>
          ))}
          {saved.length === 0 && <li className="rounded-xl bg-white/[0.03] px-3 py-3 text-center text-[13px] text-[#A3A1B5]">No saved replies yet.</li>}
        </ul>
        <div className="space-y-2 border-t border-white/[0.08] pt-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. Payout schedule" />
          <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Hi {name}, payouts go out on…" />
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={busy || !title.trim() || !body.trim()}
              onClick={() =>
                start(async () => {
                  const res = await saveSavedReply(title, body)
                  if ("error" in res) return void toast.error(res.error)
                  setTitle("")
                  setBody("")
                  onChange()
                })
              }
            >
              <BookmarkPlus /> Add saved reply
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function SupportInbox({ me }: { me: { userId: string; team: Team; name: string } }) {
  const router = useRouter()
  const params = useSearchParams()
  const [filter, setFilter] = useState<"mine" | "team" | "all" | "resolved">("mine")
  const [q, setQ] = useState("")
  const [list, setList] = useState<Conv[] | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [active, setActive] = useState<number | null>(params.get("c") && /^\d+$/.test(params.get("c")!) ? Number(params.get("c")) : null)
  const [conv, setConv] = useState<Conv | null>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [ctx, setCtx] = useState<Ctx | null>(null)
  const [agents, setAgents] = useState<Agent[]>([])
  const [saved, setSaved] = useState<Saved[]>([])
  const [draft, setDraft] = useState("")
  const [internal, setInternal] = useState(false)
  const [newOpen, setNewOpen] = useState(params.get("new") === "1")
  const [savedOpen, setSavedOpen] = useState(false)
  const [busy, start] = useTransition()
  const lastId = useRef(0)
  const endRef = useRef<HTMLDivElement>(null)
  const seesAll = me.team === "owner" || me.team === "support"
  const presetPublisher = params.get("publisher") && /^\d+$/.test(params.get("publisher")!) ? Number(params.get("publisher")) : null

  const loadList = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/support/inbox?f=${filter}&q=${encodeURIComponent(q)}`, { cache: "no-store" })
      if (!r.ok) return
      const d = await r.json()
      setList(d.conversations)
      setCounts(d.counts ?? {})
    } catch {
      /* offline */
    }
  }, [filter, q])

  const loadThread = useCallback(async (id: number, fresh = false) => {
    try {
      const r = await fetch(`/api/admin/support/thread?c=${id}&after=${fresh ? 0 : lastId.current}`, { cache: "no-store" })
      if (!r.ok) {
        if (fresh) toast.error("You can't open that chat")
        return
      }
      const d = await r.json()
      setConv(d.conversation)
      if (fresh) {
        setMessages(d.messages)
        setCtx(d.context ?? null)
        setAgents(d.agents ?? [])
        setSaved(d.savedReplies ?? [])
      } else if (d.messages.length) {
        setMessages((prev) => [...prev, ...d.messages.filter((m: Msg) => !prev.some((p) => p.id === m.id))])
      }
      if (d.messages.length) lastId.current = d.messages[d.messages.length - 1].id
    } catch {
      /* offline */
    }
  }, [])

  useEffect(() => {
    loadList()
    const t = setInterval(() => document.visibilityState === "visible" && loadList(), 8000)
    return () => clearInterval(t)
  }, [loadList])

  useEffect(() => {
    if (!active) return
    lastId.current = 0
    setMessages([])
    loadThread(active, true)
    const t = setInterval(() => document.visibilityState === "visible" && loadThread(active), 4000)
    return () => clearInterval(t)
  }, [active, loadThread])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length])

  const firstName = (ctx?.name || conv?.publisherName || "").split(" ")[0]

  const send = () => {
    const body = draft.trim()
    if (!body || !active) return
    setDraft("")
    start(async () => {
      const res = await adminSendMessage(active, body, internal)
      if ("error" in res) {
        setDraft(body)
        return void toast.error(res.error)
      }
      setInternal(false)
      await loadThread(active)
      loadList()
    })
  }

  const act = (fn: () => Promise<{ ok: true } | { error: string }>, msg: string) =>
    start(async () => {
      const res = await fn()
      if ("error" in res) return void toast.error(res.error)
      toast.success(msg)
      if (active) await loadThread(active, true)
      loadList()
    })

  const tabs = [
    { key: "mine" as const, label: "Mine", n: counts.mine },
    { key: "team" as const, label: me.team === "owner" ? "All teams" : `${TEAM_INFO[me.team].short} queue`, n: counts.team },
    ...(seesAll && me.team !== "owner" ? [{ key: "all" as const, label: "All open", n: undefined }] : []),
    { key: "resolved" as const, label: "Resolved", n: undefined },
  ]

  const agentsByTeam = useMemo(() => TEAMS.map((t) => ({ team: t, list: agents.filter((a) => a.team === t) })).filter((g) => g.list.length), [agents])

  return (
    <div className="grid h-[calc(100dvh-150px)] min-h-[560px] grid-cols-1 overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0C0C12] shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:grid-cols-[330px_minmax(0,1fr)] 2xl:grid-cols-[330px_minmax(0,1fr)_300px]">
      {/* List */}
      <aside className={cn("flex min-h-0 flex-col border-r border-white/[0.08]", active && "max-lg:hidden")}>
        <div className="space-y-2.5 border-b border-white/[0.08] p-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#8A889C]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" className="h-9 w-full rounded-lg border border-white/[0.1] pl-8 pr-2 text-[13px] outline-none focus:border-[#8B6CFF]" />
            </div>
            <Button size="icon" className="h-9 w-9" onClick={() => setNewOpen(true)} aria-label="Message a publisher">
              <MessageSquarePlus />
            </Button>
          </div>
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium", filter === t.key ? "bg-[#8B6CFF] text-white" : "text-[#CFCDE0] hover:bg-white/[0.04]")}
              >
                {t.label}
                {t.n ? <span className={cn("rounded-full px-1.5 text-[11px]", filter === t.key ? "bg-white/20" : "bg-white/[0.05]")}>{t.n}</span> : null}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {list === null ? (
            <div className="flex justify-center py-10 text-[#8A889C]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : list.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Inbox className="mx-auto h-8 w-8 text-[#8A889C]" />
              <p className="mt-2 text-[14px] font-semibold text-[#ECEBF5]">{filter === "mine" ? "No chats waiting for you" : "Nothing here"}</p>
              <p className="mt-1 text-[12.5px] text-[#A3A1B5]">New chats from publishers land here automatically.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.07]">
              {list.map((c) => {
                const unread = c.adminUnread > 0 && c.assignedTo === me.userId
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActive(c.id)
                        router.replace(`/dashboard/support?c=${c.id}`, { scroll: false })
                      }}
                      className={cn("flex w-full gap-2.5 px-3.5 py-3 text-left transition-colors", active === c.id ? "bg-[#8B6CFF]/[0.12]" : "hover:bg-white/[0.025]")}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8B6CFF] to-[#8B6CFF] text-[13px] font-semibold text-white">
                        {c.publisherName.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={cn("truncate text-[13.5px]", unread ? "font-bold text-[#ECEBF5]" : "font-semibold text-[#ECEBF5]")}>{c.publisherName}</span>
                          <span className="shrink-0 text-[11px] text-[#8A889C]">{ago(c.lastMessageAt)}</span>
                        </span>
                        <span className={cn("block truncate text-[12.5px]", unread ? "font-medium text-[#ECEBF5]" : "text-[#CFCDE0]")}>{c.subject}</span>
                        <span className="block truncate text-[12px] text-[#8A889C]">{c.preview}</span>
                        <span className="mt-1 flex items-center gap-1.5">
                          <span className={cn("rounded px-1.5 py-px text-[10.5px] font-semibold", STATUS_PILL[c.status])}>{STATUS_LABEL[c.status]}</span>
                          <span className="truncate text-[11px] text-[#8A889C]">
                            {c.topicLabel}
                            {c.assignedTo && c.assignedTo !== me.userId ? ` · ${c.assigneeName}` : !c.assignedTo ? " · Unassigned" : ""}
                          </span>
                          {unread && <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[#8B6CFF]" />}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Thread */}
      <section className={cn("flex min-h-0 min-w-0 flex-col", !active && "max-lg:hidden")}>
        {!active || !conv ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            {active ? (
              <Loader2 className="h-6 w-6 animate-spin text-[#8A889C]" />
            ) : (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#8B6CFF]/[0.12] text-[#B9A9FF]">
                  <Inbox className="h-6 w-6" />
                </span>
                <p className="mt-3 text-[15px] font-semibold text-[#ECEBF5]">Pick a chat</p>
                <p className="mt-1 max-w-xs text-[13px] text-[#A3A1B5]">Chats are routed by topic to the right team, then to whoever is online with the fewest open chats.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <header className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] px-4 py-3">
              <button type="button" className="lg:hidden" onClick={() => setActive(null)} aria-label="Back to chats">
                <ArrowLeft className="h-5 w-5 text-[#A3A1B5]" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-[#ECEBF5]">{conv.subject}</p>
                <p className="truncate text-[12.5px] text-[#A3A1B5]">
                  <Link href={`/dashboard/affiliates/${conv.affiliateId}`} className="font-medium text-[#CFCDE0] hover:text-[#B9A9FF]">
                    {conv.publisherName}
                  </Link>{" "}
                  · {conv.topicLabel} · #{conv.id}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" disabled={busy}>
                    <UserCheck /> {conv.assignedTo === me.userId ? "You" : conv.assigneeName ?? "Unassigned"}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  {conv.assignedTo !== me.userId && <DropdownMenuItem onSelect={() => act(() => adminAssignConversation(conv.id, "me"), "It's yours")}>Take this chat</DropdownMenuItem>}
                  {seesAll &&
                    agentsByTeam.map((g) => (
                      <div key={g.team}>
                        <DropdownMenuLabel className="text-[12.5px] text-[#8A889C]">{TEAM_INFO[g.team].label}</DropdownMenuLabel>
                        {g.list.map((a) => (
                          <DropdownMenuItem key={a.userId} disabled={a.userId === conv.assignedTo} onSelect={() => act(() => adminAssignConversation(conv.id, a.userId), `Assigned to ${a.name}`)}>
                            <span className={cn("h-2 w-2 rounded-full", a.online ? "bg-[#4BE3B0]" : "bg-white/[0.2]")} /> {a.name}
                          </DropdownMenuItem>
                        ))}
                      </div>
                    ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[12.5px] text-[#8A889C]">Send to a team</DropdownMenuLabel>
                  {TEAMS.filter((t) => t !== "owner").map((t) => (
                    <DropdownMenuItem key={t} onSelect={() => act(() => adminAssignConversation(conv.id, `team:${t}`), `Moved to ${TEAM_INFO[t].label}`)}>
                      {TEAM_INFO[t].label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              {conv.status === "resolved" ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => act(() => adminSetConversationStatus(conv.id, "open"), "Reopened")}>
                  <RotateCcw /> Reopen
                </Button>
              ) : (
                <Button size="sm" disabled={busy} onClick={() => act(() => adminSetConversationStatus(conv.id, "resolved"), "Marked resolved")}>
                  <CheckCircle2 /> Resolve
                </Button>
              )}
            </header>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-white/[0.02] px-4 py-4">
              {messages.map((m) =>
                m.sender === "system" ? (
                  <p key={m.id} className="text-center text-[11.5px] text-[#8A889C]">
                    {m.body} · {ago(m.createdAt)}
                  </p>
                ) : (
                  <div key={m.id} className={cn("flex flex-col", m.sender === "admin" ? "items-end" : "items-start")}>
                    <span className="mb-1 px-1 text-[11.5px] text-[#8A889C]">
                      {m.sender === "admin" ? m.senderName ?? "Admin" : conv.publisherName}
                      {m.internal ? " · internal note" : m.sender === "admin" && m.publicName ? ` · seen as ${m.publicName}` : ""} · {ago(m.createdAt)}
                    </span>
                    <div
                      className={cn(
                        "max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed",
                        m.internal
                          ? "rounded-br-md border border-[#FFC857]/30 bg-[#FFC857]/[0.12] text-[#FFC857]"
                          : m.sender === "admin"
                            ? "rounded-br-md bg-[#8B6CFF] text-white"
                            : "rounded-bl-md border border-white/[0.09] bg-[#0C0C12] text-[#ECEBF5]",
                      )}
                    >
                      {m.internal && <Lock className="mb-0.5 mr-1 inline h-3 w-3" />}
                      {m.body}
                    </div>
                  </div>
                ),
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-white/[0.08] p-3">
              <div className={cn("rounded-xl border p-1.5 transition-colors", internal ? "border-[#FFC857]/30 bg-[#FFC857]/[0.08]" : "border-white/[0.1] focus-within:border-[#8B6CFF]")}>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      send()
                    }
                  }}
                  rows={2}
                  placeholder={internal ? "Internal note: only admins see this" : `Reply to ${firstName || "the publisher"}…`}
                  className="max-h-40 w-full resize-none bg-transparent px-2 py-1.5 text-[14px] outline-none"
                />
                <div className="flex flex-wrap items-center gap-1.5 px-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="ghost" className="h-8 text-[12.5px]">
                        <BookmarkPlus /> Saved replies
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-72">
                      {saved.length === 0 && <DropdownMenuLabel className="font-normal text-[#8A889C]">No saved replies yet</DropdownMenuLabel>}
                      {saved.map((s) => (
                        <DropdownMenuItem key={s.id} onSelect={() => setDraft((d) => (d ? `${d}\n` : "") + s.body.replaceAll("{name}", firstName || "there"))}>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{s.title}</span>
                            <span className="block truncate text-[12px] text-[#8A889C]">{s.body}</span>
                          </span>
                        </DropdownMenuItem>
                      ))}
                      {seesAll && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => setSavedOpen(true)}>Manage saved replies…</DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <button
                    type="button"
                    onClick={() => setInternal((v) => !v)}
                    className={cn("flex h-8 items-center gap-1 rounded-md px-2 text-[12.5px] font-medium", internal ? "bg-[#FFC857]/[0.12] text-[#FFC857]" : "text-[#A3A1B5] hover:bg-white/[0.04]")}
                  >
                    <Lock className="h-3.5 w-3.5" /> Internal note
                  </button>
                  <span className="ml-auto hidden text-[11.5px] text-[#8A889C] sm:inline">Enter to send · Shift+Enter for a new line</span>
                  <Button size="sm" disabled={busy || !draft.trim()} onClick={send}>
                    {busy ? <Loader2 className="animate-spin" /> : <Send />} {internal ? "Add note" : "Send"}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Context */}
      <aside className="hidden min-h-0 overflow-y-auto border-l border-white/[0.08] p-4 2xl:block">
        {ctx ? (
          <div className="space-y-4 text-[13px]">
            <div>
              <p className="text-[15px] font-semibold text-[#ECEBF5]">{ctx.name}</p>
              <p className="truncate text-[12.5px] text-[#A3A1B5]">{ctx.email}</p>
              <p className="mt-1 text-[12px] text-[#8A889C]">
                #{ctx.publisherId} · <span className="capitalize">{ctx.status}</span>
                {ctx.country ? ` · ${ctx.country}` : ""} · {ctx.chats} chat{ctx.chats === 1 ? "" : "s"}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.03] p-3">
              <p className="text-[12px] text-[#A3A1B5]">Balance</p>
              <p className="text-[20px] font-semibold tabular-nums text-[#ECEBF5]">{money(ctx.balance)}</p>
              {ctx.nextPayout && (
                <p className="mt-1 text-[12px] text-[#A3A1B5]">
                  Next payout {ctx.nextPayout.date}: {ctx.nextPayout.ready ? <b className="text-[#4BE3B0]">{money(ctx.nextPayout.amount)}</b> : ctx.nextPayout.reason}
                </p>
              )}
              {ctx.hold && <p className="mt-1 text-[12px] font-medium text-[#FFC857]">Payouts on hold</p>}
            </div>
            <div>
              <p className="text-[12px] font-medium text-[#8A889C]">Payout method</p>
              <p className="truncate font-mono text-[12.5px] text-[#ECEBF5]">{ctx.method ?? "Not set"}</p>
            </div>
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-[#8A889C]">Latest conversions</p>
              <ul className="space-y-1.5">
                {ctx.recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/dashboard/conversions?open=${r.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                      <span className="min-w-0 flex-1 truncate">{r.offer}</span>
                      <span className="text-[11px] capitalize text-[#8A889C]">{r.status === "chargeback" ? "reversed" : r.status}</span>
                      <span className="font-medium tabular-nums">{money(r.payout)}</span>
                    </Link>
                  </li>
                ))}
                {ctx.recent.length === 0 && <li className="text-[12.5px] text-[#8A889C]">None yet</li>}
              </ul>
            </div>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href={`/dashboard/affiliates/${ctx.affiliateId}`}>
                <ExternalLink /> Open publisher page
              </Link>
            </Button>
            <div className="flex items-center gap-2 text-[12px] text-[#8A889C]">
              Routed to <RoleChip team={conv?.team ?? "support"} />
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[#8A889C]">Publisher details show here.</p>
        )}
      </aside>

      <NewChatDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        presetPublisher={presetPublisher}
        onCreated={(id) => {
          setFilter("mine")
          setActive(id)
          router.replace(`/dashboard/support?c=${id}`, { scroll: false })
          loadList()
        }}
      />
      <SavedRepliesDialog
        open={savedOpen}
        onOpenChange={setSavedOpen}
        saved={saved}
        onChange={() => active && loadThread(active, true)}
      />
    </div>
  )
}
