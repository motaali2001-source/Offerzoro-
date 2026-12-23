"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Gift, Loader2, Receipt, Search, User, Wallet } from "lucide-react"
import { adminSearch, type AdminSearchResult } from "@/app/actions/admin-console"
import { cn } from "@/lib/utils"

const ICONS = { publisher: User, offer: Gift, conversion: Receipt, payout: Wallet }
const LABELS = { publisher: "Publisher", offer: "Offer", conversion: "Conversion", payout: "Payout" }

/** Global admin search: publishers, offers, click / transaction IDs and payouts. */
export function AdminSearch({ dark = false, onNavigate }: { dark?: boolean; onNavigate?: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [results, setResults] = useState<AdminSearchResult[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pending, startTransition] = useTransition()
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) {
      setResults([])
      return
    }
    const t = setTimeout(() => {
      startTransition(async () => {
        try {
          setResults(await adminSearch(term))
          setActive(0)
        } catch {
          setResults([])
        }
      })
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !dark && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("mousedown", onClick)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("mousedown", onClick)
    }
  }, [dark])

  const go = (r: AdminSearchResult) => {
    setOpen(false)
    setQ("")
    onNavigate?.()
    router.push(r.href)
  }

  return (
    <div ref={boxRef} className="relative w-full">
      <Search className={cn("pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2", dark ? "text-white/40" : "text-muted-foreground")} />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, results.length - 1))
          } else if (e.key === "ArrowUp") {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === "Enter" && results[active]) {
            go(results[active])
          } else if (e.key === "Escape") {
            setOpen(false)
          }
        }}
        placeholder="Search publishers, offers, click or transaction IDs"
        aria-label="Search the admin"
        className={cn(
          "h-11 w-full rounded-[10px] pl-11 pr-10 text-[14px] outline-none transition",
          dark
            ? "bg-white/[0.07] text-white ring-1 ring-inset ring-white/10 placeholder:text-white/35 focus:ring-white/30"
            : "bg-[#0C0C12] text-[#ECEBF5] ring-1 ring-inset ring-white/10 placeholder:text-[#8A889C] focus:ring-[#8B6CFF]/70",
        )}
      />
      {pending ? (
        <Loader2 className={cn("absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin", dark ? "text-white/50" : "text-muted-foreground")} />
      ) : (
        !dark && (
          <kbd className="absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md bg-canvas px-1.5 py-0.5 text-[11px] text-muted-foreground ring-1 ring-ink/10 xl:block">
            /
          </kbd>
        )
      )}

      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[420px] overflow-y-auto rounded-[12px] bg-[#111118] p-2 text-[#ECEBF5] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
          {results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{pending ? "Searching..." : "No matches"}</p>
          ) : (
            results.map((r, i) => {
              const Icon = ICONS[r.type]
              return (
                <button
                  key={`${r.type}-${r.id}`}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn("flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left", i === active && "bg-white/[0.06]")}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#8B6CFF]/[0.14] text-[#CBC0FF]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{r.title}</span>
                    <span className="block truncate text-[12px] text-muted-foreground">{r.subtitle}</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-0.5 text-[11.5px] text-[#A3A1B5]">{LABELS[r.type]}</span>
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
