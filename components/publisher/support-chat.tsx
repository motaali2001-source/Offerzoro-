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
    { q: "When do I get paid?", a: "Payouts go out automatically on payout days for earnings older than the hold period. Need it sooner? Press Withdraw in your Wallet to take unlocked money now for a small early fee.", href: "/publisher/payments", link: "Open Wallet" },
    { q: "How do I change where I'm paid?", a: "In your Wallet, press Methods. We email you a code to confirm new details, and they wait 24 hours for your safety. You can keep several methods and pick the default.", href: "/publisher/payments?tab=method", link: "Change method" },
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
    return <p className="mx-auto max-w-[85%] py-1 text-center text-[12.5px] text-oz-faint">{m.body}</p>
  }
  const mine = m.sender === "publisher"
  return (
    <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
      {!mine && <span className="mb-1 ml-1 text-[12.5px] font-medium text-oz-faint">{m.senderName ?? "Support"} · OfferZoro Support</span>}
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed",
          mine ? "rounded-br-md bg-[linear-gradient(135deg,#D9C29A,#B99766)] text-[#1A140A]" : "rounded-bl-md border border-oz-ink/[0.08] bg-oz-ink/[0.06] text-oz-ink",
        )}
      >
        {m.body}
      </div>
      <span className="mt-1 px-1 text-[12px] text-oz-faint">{time(m.createdAt)}</span>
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
        <div className="flex items-center gap-2 border-b border-oz-ink/[0.07] px-4 py-3">
          <button type="button" onClick={() => (setView("list"), loadList())} className="flex h-8 w-8 items-center justify-center rounded-full text-oz-muted hover:bg-oz-ink/[0.06] hover:text-oz-ink" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15.5px] font-semibold text-oz-ink">{conv?.subject ?? "Chat"}</p>
            <p className="truncate text-[13px] text-oz-faint">
              {closed ? "Closed" : conv?.assigneeName ? `${conv.assigneeName} is helping you` : "Finding the right person…"} · {conv?.topicLabel}
            </p>
          </div>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex justify-center py-10 text-oz-faint">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            messages.map((m) => <Bubble key={m.id} m={m} />)
          )}
          <div ref={endRef} />
        </div>
        {closed && !conv?.rating ? (
          <div className="border-t border-oz-ink/[0.07] px-4 py-3">
            <p className="text-[14px] text-oz-muted">How did we do?</p>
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
                  <Star className={cn("h-6 w-6", n <= rating ? "fill-oz-warn text-oz-warn" : "text-oz-ghost")} />
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="border-t border-oz-ink/[0.07] p-3">
          <div className="flex items-end gap-2 rounded-2xl border border-oz-ink/[0.1] bg-oz-ink/[0.04] p-1.5 focus-within:border-pz">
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
              className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] text-oz-ink outline-none placeholder:text-oz-faint"
            />
            <button
              type="button"
              onClick={send}
              disabled={busy || !draft.trim()}
              aria-label="Send"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-oz-ink text-oz-on-ink transition hover:bg-oz-ink/90 disabled:opacity-40"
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
              className="mt-2 flex items-center gap-1 px-1 text-[13px] text-oz-faint hover:text-oz-body"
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
        <div className="flex items-center gap-2 border-b border-oz-ink/[0.07] px-4 py-3">
          <button type="button" onClick={() => (topic ? setTopic(null) : setView("list"))} className="flex h-8 w-8 items-center justify-center rounded-full text-oz-muted hover:bg-oz-ink/[0.06] hover:text-oz-ink" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <p className="text-[15.5px] font-semibold text-oz-ink">{t ? t.label : "What do you need help with?"}</p>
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
                  className="flex w-full items-center gap-3 rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] px-4 py-3 text-left transition hover:border-pz/50 hover:bg-oz-ink/[0.05]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold text-oz-ink">{x.label}</span>
                    <span className="block text-[13.5px] text-oz-faint">{x.hint}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-oz-faint" />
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
                  <p className="text-[14px] font-medium text-oz-muted">Quick answers</p>
                  {QUICK[t.key].map((qa) => (
                    <details key={qa.q} className="group rounded-2xl border border-oz-ink/[0.08] bg-oz-ink/[0.03] px-4 py-3">
                      <summary className="cursor-pointer list-none text-[15px] font-medium text-oz-ink">{qa.q}</summary>
                      <p className="mt-2 text-[14px] leading-relaxed text-oz-muted">{qa.a}</p>
                      {qa.href && (
                        <Link href={qa.href} className="mt-2 inline-block text-[14px] font-medium text-pz-soft hover:underline">
                          {qa.link} →
                        </Link>
                      )}
                    </details>
                  ))}
                </div>
              ) : null}
              <div className="space-y-2">
                <p className="text-[14px] font-medium text-oz-muted">Still need help? Message us</p>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short title (optional)"
                  className="h-11 w-full rounded-xl border border-oz-ink/[0.1] bg-oz-ink/[0.04] px-3.5 text-[15px] text-oz-ink outline-none placeholder:text-oz-faint focus:border-pz"
                />
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={5}
                  required
                  placeholder={t.key === "tracking" ? "Which offer, when, and your click ID if you have it…" : "Tell us what's going on…"}
                  className="w-full resize-none rounded-xl border border-oz-ink/[0.1] bg-oz-ink/[0.04] px-3.5 py-3 text-[15px] text-oz-ink outline-none placeholder:text-oz-faint focus:border-pz"
                />
              </div>
              <button
                type="submit"
                disabled={busy || draft.trim().length < 2}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-oz-ink text-[15px] font-semibold text-oz-on-ink transition hover:bg-oz-ink/90 disabled:opacity-40"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Start chat
              </button>
              <p className="text-center text-[13px] text-oz-faint">We route you to the right person. You&apos;ll get an email when they reply.</p>
            </form>
          )}
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------- list --
  return (
    <div className={cn("flex flex-col", frame)}>
      <div className="flex items-center justify-between gap-2 border-b border-oz-ink/[0.07] px-4 py-3">
        <div>
          <p className="text-[16px] font-semibold text-oz-ink">Support</p>
          <p className="text-[13px] text-oz-faint">Real people from the OfferZoro team</p>
        </div>
        <button type="button" onClick={() => setView("new")} className="flex h-9 items-center gap-1.5 rounded-full bg-oz-ink px-3.5 text-[14px] font-semibold text-oz-on-ink hover:bg-oz-ink/90">
          <Plus className="h-4 w-4" /> New chat
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {list === null ? (
          <div className="flex justify-center py-12 text-oz-faint">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : list.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-oz-ink/10 bg-oz-ink/[0.05] text-pz-soft">
              <Headphones className="h-5 w-5" />
            </span>
            <p className="mt-3 text-[16px] font-semibold text-oz-ink">How can we help?</p>
            <p className="mt-1 text-[14px] text-oz-muted">Ask about payouts, tracking, your offerwall or your account.</p>
            <button type="button" onClick={() => setView("new")} className="mt-5 h-10 rounded-full bg-oz-ink px-5 text-[14.5px] font-semibold text-oz-on-ink">
              Start a chat
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-oz-ink/[0.06]">
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => open(c.id)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-oz-ink/[0.03]">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", c.publisherUnread > 0 ? "bg-pz" : "bg-transparent")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[15px]", c.publisherUnread > 0 ? "font-semibold text-oz-ink" : "font-medium text-oz-ink")}>{c.subject}</span>
                      <span className="shrink-0 text-[12.5px] text-oz-faint">{time(c.lastMessageAt)}</span>
                    </span>
                    <span className="block truncate text-[13.5px] text-oz-faint">
                      {c.lastMessageBy === "admin" ? `${c.assigneeName ?? "Support"}: ` : "You: "}
                      {c.preview}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1.5 text-[12.5px] text-oz-faint">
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
        <div className="fixed inset-0 z-[80] flex flex-col bg-oz-surface pt-[env(safe-area-inset-top)] lg:inset-auto lg:bottom-24 lg:right-6 lg:h-[620px] lg:max-h-[calc(100dvh-8rem)] lg:w-[390px] lg:overflow-hidden lg:rounded-[24px] lg:border lg:border-oz-ink/[0.1] lg:bg-oz-surface lg:pt-0 lg:shadow-[0_30px_80px_-20px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.8))]">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-oz-muted hover:bg-oz-ink/[0.08] hover:text-oz-ink lg:hidden"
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
          "fixed bottom-[96px] right-4 z-[81] flex h-14 w-14 items-center justify-center rounded-full text-oz-ink shadow-[0_16px_40px_-12px_rgba(217,194,154,0.8)] transition-transform hover:scale-105 lg:bottom-6 lg:right-6",
          "bg-[linear-gradient(135deg,#D9C29A,#B99766)]",
          open && "max-lg:hidden",
        )}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-oz-bad px-1 text-[12px] font-bold ring-2 ring-oz-surface">{unread}</span>
        )}
      </button>
    </>
  )
}
