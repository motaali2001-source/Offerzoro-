"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { ArrowLeft, CheckCircle2, ChevronRight, Headphones, Loader2, MessageCircle, Plus, Send, Star, X } from "lucide-react"
import { closeSupportChat, sendSupportMessage, startSupportChat } from "@/app/actions/support-publisher"
import { SUPPORT_TOPICS } from "@/lib/ops/teams"
import { cn } from "@/lib/utils"

type Conversation = {
  id: number
  topic: string
  topicLabel: string
  subject: string
  status: "open" | "waiting" | "resolved"
  assigneeName: string | null
  lastMessageAt: string
  lastMessageBy: string
  preview: string
  publisherUnread: number
  rating: number | null
}
type Message = { id: number; sender: "publisher" | "admin" | "system"; senderName: string | null; body: string; createdAt: string }

const QUICK: Record<string, { q: string; a: string; href?: string; link?: string }[]> = {
  payments: [
    { q: "When do I get paid?", a: "Payouts go out automatically on payout days for earnings older than the hold period. Need it sooner? Press Withdraw now on Payments to take unlocked money for a small early fee.", href: "/publisher/payments", link: "Open Payments" },
    { q: "How do I change where I'm paid?", a: "On Payments, open Settings and press Change next to your payout method. We email you a code to confirm, and new details wait 24 hours for your safety. Methods you've used stay saved, so you can switch the default.", href: "/publisher/payments?tab=settings", link: "Change method" },
  ],
  tracking: [
    { q: "A conversion is missing", a: "Conversions can take up to 24 hours to confirm. If it's later than that, send us the offer, the time and your click ID below." },
    { q: "My postback isn't firing", a: "Check your URL and the delivery log on Postbacks. Every attempt and its answer is listed there.", href: "/publisher/postbacks", link: "Open Postbacks" },
  ],
  offerwall: [{ q: "How do I add the wall to my site or app?", a: "Open your offerwall and copy the iframe or link from the Integrate step.", href: "/publisher/offerwall", link: "Open Offerwalls" }],
  account: [{ q: "My account is still pending", a: "We review new accounts within 1–2 business days. Tell us about your traffic below to speed it up." }],
  other: [],
}

const time = (iso: string) => {
  const d = new Date(iso)
  const today = new Date().toDateString() === d.toDateString()
  return today ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function Bubble({ m }: { m: Message }) {
  if (m.sender === "system") {
    return <p className="mx-auto max-w-[85%] py-1 text-center text-[11.5px] text-white/35">{m.body}</p>
  }
  const mine = m.sender === "publisher"
  return (
    <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
      {!mine && <span className="mb-1 ml-1 text-[11.5px] font-medium text-white/45">{m.senderName ?? "Support"} · OfferZoro Support</span>}
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed",
          mine ? "rounded-br-md bg-[linear-gradient(135deg,#7C5CFF,#5B3DF5)] text-white" : "rounded-bl-md border border-white/[0.08] bg-white/[0.06] text-white/90",
        )}
      >
        {m.body}
      </div>
      <span className="mt-1 px-1 text-[10.5px] text-white/30">{time(m.createdAt)}</span>
    </div>
  )
}

export function SupportChat({ variant = "widget", openId, onUnread }: { variant?: "widget" | "page"; openId?: number | null; onUnread?: (n: number) => void }) {
  const [view, setView] = useState<"list" | "new" | "thread">(openId ? "thread" : "list")
  const [list, setList] = useState<Conversation[] | null>(null)
  const [active, setActive] = useState<number | null>(openId ?? null)
  const [conv, setConv] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [topic, setTopic] = useState<string | null>(null)
  const [subject, setSubject] = useState("")
  const [draft, setDraft] = useState("")
  const [busy, start] = useTransition()
  const [rating, setRating] = useState(0)
  const endRef = useRef<HTMLDivElement>(null)
  const lastId = useRef(0)

  const loadList = useCallback(async () => {
    try {
      const r = await fetch("/api/support/conversations", { cache: "no-store" })
      if (!r.ok) return
      const d = (await r.json()) as { conversations: Conversation[]; unread: number }
      setList(d.conversations)
      onUnread?.(d.unread)
    } catch {
      /* offline */
    }
  }, [onUnread])

  const loadThread = useCallback(async (id: number, fresh = false) => {
    try {
      const r = await fetch(`/api/support/thread?c=${id}&after=${fresh ? 0 : lastId.current}`, { cache: "no-store" })
      if (!r.ok) return
      const d = (await r.json()) as { conversation: Conversation; messages: Message[] }
      setConv(d.conversation)
      if (fresh) setMessages(d.messages)
      else if (d.messages.length) setMessages((prev) => [...prev, ...d.messages.filter((m) => !prev.some((p) => p.id === m.id))])
      if (d.messages.length) lastId.current = d.messages[d.messages.length - 1].id
    } catch {
      /* offline */
    }
  }, [])

  useEffect(() => {
    loadList()
  }, [loadList])

  useEffect(() => {
    if (view !== "thread" || !active) return
    lastId.current = 0
    loadThread(active, true)
    const t = setInterval(() => document.visibilityState === "visible" && loadThread(active), 4000)
    return () => clearInterval(t)
  }, [view, active, loadThread])

  useEffect(() => {
    if (view !== "list") return
    const t = setInterval(() => document.visibilityState === "visible" && loadList(), 15000)
    return () => clearInterval(t)
  }, [view, loadList])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length])

  const open = (id: number) => {
    setActive(id)
    setView("thread")
  }

  const send = () => {
    const body = draft.trim()
    if (!body || !active) return
    setDraft("")
    start(async () => {
      const res = await sendSupportMessage(active, body)
      if ("error" in res) {
        setDraft(body)
        return void toast.error(res.error)
      }
      await loadThread(active)
    })
  }

  const frame = variant === "widget" ? "h-full" : "min-h-[560px]"

  // ------------------------------------------------------------ thread --
  if (view === "thread" && active) {
    const closed = conv?.status === "resolved"
    return (
      <div className={cn("flex flex-col", frame)}>
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3">
          <button type="button" onClick={() => (setView("list"), loadList())} className="flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/[0.06] hover:text-white" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-semibold text-white">{conv?.subject ?? "Chat"}</p>
            <p className="truncate text-[12px] text-white/45">
              {closed ? "Closed" : conv?.assigneeName ? `${conv.assigneeName} is helping you` : "Finding the right person…"} · {conv?.topicLabel}
            </p>
          </div>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex justify-center py-10 text-white/40">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            messages.map((m) => <Bubble key={m.id} m={m} />)
          )}
          <div ref={endRef} />
        </div>
        {closed && !conv?.rating ? (
          <div className="border-t border-white/[0.07] px-4 py-3">
            <p className="text-[13px] text-white/60">How did we do?</p>
            <div className="mt-1.5 flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} stars`}
                  onClick={() => {
                    setRating(n)
                    start(async () => {
                      await closeSupportChat(active, n)
                      toast.success("Thanks for the feedback")
                      loadThread(active, true)
                    })
                  }}
                >
                  <Star className={cn("h-6 w-6", n <= rating ? "fill-[#F6C454] text-[#F6C454]" : "text-white/25")} />
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="border-t border-white/[0.07] p-3">
          <div className="flex items-end gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.04] p-1.5 focus-within:border-[#8C70FF]">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              rows={1}
              placeholder={closed ? "Write to reopen this chat…" : "Write a message…"}
              className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[14px] text-white outline-none placeholder:text-white/30"
            />
            <button
              type="button"
              onClick={send}
              disabled={busy || !draft.trim()}
              aria-label="Send"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#07080C] transition hover:bg-white/90 disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
          {!closed && (
            <button
              type="button"
              onClick={() =>
                start(async () => {
                  await closeSupportChat(active, null)
                  loadThread(active, true)
                })
              }
              className="mt-2 flex items-center gap-1 px-1 text-[12px] text-white/40 hover:text-white/70"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> My question is answered, close the chat
            </button>
          )}
        </div>
      </div>
    )
  }

  // --------------------------------------------------------------- new --
  if (view === "new") {
    const t = SUPPORT_TOPICS.find((x) => x.key === topic)
    return (
      <div className={cn("flex flex-col", frame)}>
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3">
          <button type="button" onClick={() => (topic ? setTopic(null) : setView("list"))} className="flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/[0.06] hover:text-white" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <p className="text-[14.5px] font-semibold text-white">{t ? t.label : "What do you need help with?"}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {!t ? (
            <div className="space-y-2">
              {SUPPORT_TOPICS.map((x) => (
                <button
                  key={x.key}
                  type="button"
                  onClick={() => {
                    setTopic(x.key)
                    setSubject("")
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-left transition hover:border-[#8C70FF]/50 hover:bg-white/[0.05]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold text-white">{x.label}</span>
                    <span className="block text-[12.5px] text-white/45">{x.hint}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-white/30" />
                </button>
              ))}
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                start(async () => {
                  const res = await startSupportChat(t.key, subject, draft)
                  if ("error" in res) return void toast.error(res.error)
                  setDraft("")
                  setSubject("")
                  setTopic(null)
                  open(res.id)
                })
              }}
            >
              {QUICK[t.key]?.length ? (
                <div className="space-y-2">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/40">Quick answers</p>
                  {QUICK[t.key].map((qa) => (
                    <details key={qa.q} className="group rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                      <summary className="cursor-pointer list-none text-[14px] font-medium text-white">{qa.q}</summary>
                      <p className="mt-2 text-[13px] leading-relaxed text-white/60">{qa.a}</p>
                      {qa.href && (
                        <Link href={qa.href} className="mt-2 inline-block text-[13px] font-medium text-[#C2B6FF] hover:underline">
                          {qa.link} →
                        </Link>
                      )}
                    </details>
                  ))}
                </div>
              ) : null}
              <div className="space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/40">Still need help? Message us</p>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short title (optional)"
                  className="h-11 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-[14px] text-white outline-none placeholder:text-white/30 focus:border-[#8C70FF]"
                />
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={5}
                  required
                  placeholder={t.key === "tracking" ? "Which offer, when, and your click ID if you have it…" : "Tell us what's going on…"}
                  className="w-full resize-none rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-3 text-[14px] text-white outline-none placeholder:text-white/30 focus:border-[#8C70FF]"
                />
              </div>
              <button
                type="submit"
                disabled={busy || draft.trim().length < 2}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-semibold text-[#07080C] transition hover:bg-white/90 disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Start chat
              </button>
              <p className="text-center text-[12px] text-white/35">We route you to the right person. You&apos;ll get an email when they reply.</p>
            </form>
          )}
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------- list --
  return (
    <div className={cn("flex flex-col", frame)}>
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
        <div>
          <p className="text-[15px] font-semibold text-white">Support</p>
          <p className="text-[12px] text-white/45">Real people from the OfferZoro team</p>
        </div>
        <button type="button" onClick={() => setView("new")} className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#07080C] hover:bg-white/90">
          <Plus className="h-4 w-4" /> New chat
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {list === null ? (
          <div className="flex justify-center py-12 text-white/40">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : list.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-[#C2B6FF]">
              <Headphones className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[15px] font-semibold text-white">How can we help?</p>
            <p className="mt-1 text-[13px] text-white/50">Ask about payouts, tracking, your offerwall or your account.</p>
            <button type="button" onClick={() => setView("new")} className="mt-5 h-10 rounded-full bg-white px-5 text-[13.5px] font-semibold text-[#07080C]">
              Start a chat
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => open(c.id)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-white/[0.03]">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", c.publisherUnread > 0 ? "bg-[#8C70FF]" : "bg-transparent")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[14px]", c.publisherUnread > 0 ? "font-semibold text-white" : "font-medium text-white/85")}>{c.subject}</span>
                      <span className="shrink-0 text-[11.5px] text-white/35">{time(c.lastMessageAt)}</span>
                    </span>
                    <span className="block truncate text-[12.5px] text-white/45">
                      {c.lastMessageBy === "admin" ? `${c.assigneeName ?? "Support"}: ` : "You: "}
                      {c.preview}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-white/35">
                      {c.status === "resolved" ? "Closed" : c.status === "waiting" ? "Answered" : "Open"} · {c.topicLabel}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Floating chat button on every publisher page. */
export function SupportWidget() {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const r = await fetch("/api/support/conversations", { cache: "no-store" })
        if (r.ok) setUnread(((await r.json()) as { unread: number }).unread)
      } catch {
        /* offline */
      }
    }
    check()
    const t = setInterval(check, 30000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const openIt = () => setOpen(true)
    window.addEventListener("oz:open-support", openIt)
    return () => window.removeEventListener("oz:open-support", openIt)
  }, [])

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-[#07080C] pt-[env(safe-area-inset-top)] lg:inset-auto lg:bottom-24 lg:right-6 lg:h-[620px] lg:max-h-[calc(100dvh-8rem)] lg:w-[390px] lg:overflow-hidden lg:rounded-[24px] lg:border lg:border-white/[0.1] lg:bg-[#0B0C12] lg:pt-0 lg:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-white/50 hover:bg-white/[0.08] hover:text-white lg:hidden"
            aria-label="Close support"
          >
            <X className="h-4 w-4" />
          </button>
          <SupportChat variant="widget" onUnread={setUnread} />
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close support chat" : "Open support chat"}
        className={cn(
          "fixed bottom-[96px] right-4 z-[81] flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_16px_40px_-12px_rgba(124,92,255,0.8)] transition-transform hover:scale-105 lg:bottom-6 lg:right-6",
          "bg-[linear-gradient(135deg,#8C70FF,#5B3DF5)]",
          open && "max-lg:hidden",
        )}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF5C7A] px-1 text-[11px] font-bold ring-2 ring-[#07080C]">{unread}</span>
        )}
      </button>
    </>
  )
}
