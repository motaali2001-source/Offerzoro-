"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle,
  ClipboardList,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  MousePointerClick,
  Network,
  Settings,
  ShieldAlert,
  Users,
  Wallet,
  X,
  Webhook,
} from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { BrandLockup } from "@/components/home/brand"
import { AdminSearch } from "@/components/admin/admin-search"
import type { AdminCounts } from "@/app/actions/admin-console"
import { cn } from "@/lib/utils"

interface AppLayoutProps {
  children: React.ReactNode
  user?: { id: string; name: string; email: string; image?: string | null }
  counts?: AdminCounts | null
}

type Item = { href: string; label: string; icon: typeof LayoutDashboard; badge?: keyof AdminCounts; exact?: boolean }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Command center", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/statistics", label: "Statistics", icon: BarChart3 },
    ],
  },
  {
    title: "Publishers",
    items: [
      { href: "/dashboard/affiliates", label: "Publishers", icon: Users },
      { href: "/dashboard/requests", label: "Approvals", icon: ClipboardList, badge: "pendingPublishers" },
      { href: "/dashboard/offerwalls", label: "Offerwalls", icon: LayoutGrid },
    ],
  },
  {
    title: "Offers & traffic",
    items: [
      { href: "/dashboard/offers", label: "Offers", icon: Gift },
      { href: "/dashboard/networks", label: "Networks", icon: Network, badge: "networkErrors" },
      { href: "/dashboard/conversions", label: "Conversions", icon: CheckCircle, badge: "pendingConversions" },
      { href: "/dashboard/postbacks", label: "Postbacks", icon: Webhook },
      { href: "/dashboard/tracking", label: "Clicks & tracking", icon: MousePointerClick },
    ],
  },
  {
    title: "Money & risk",
    items: [
      { href: "/dashboard/payouts", label: "Payouts", icon: Wallet, badge: "openPayouts" },
      { href: "/dashboard/chargebacks", label: "Chargebacks", icon: AlertTriangle },
      { href: "/dashboard/fraud", label: "Fraud & risk", icon: ShieldAlert },
    ],
  },
  {
    title: "System",
    items: [{ href: "/dashboard/settings", label: "Settings", icon: Settings }],
  },
]

function isActive(pathname: string, item: Item) {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(item.href + "/")
}

/** Small spinner on a nav item while its page loads, so every tap gets instant feedback. */
function NavPending() {
  const { pending } = useLinkStatus()
  return pending ? <span aria-hidden="true" className="ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white" /> : null
}

function Nav({ counts, onNavigate, large }: { counts?: AdminCounts | null; onNavigate?: () => void; large?: boolean }) {
  const pathname = usePathname() || ""
  return (
    <nav aria-label="Admin" className="space-y-5">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/30">{group.title}</p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item)
              const count = item.badge && counts ? counts[item.badge] : 0
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl px-3.5 font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98]",
                    large ? "py-3 text-[16px]" : "py-2 text-[14px]",
                    active
                      ? "bg-[#6C5CFF] text-white shadow-[0_10px_30px_-12px_rgba(108,92,255,0.9)]"
                      : "text-white/65 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-white" : "text-white/45 group-hover:text-white/80")} />
                  <span className="truncate">{item.label}</span>
                  <NavPending />
                  {count > 0 && (
                    <span
                      className={cn(
                        "ml-auto min-w-6 rounded-full px-2 py-0.5 text-center text-[11px] font-bold tabular-nums",
                        item.badge === "networkErrors" ? "bg-rose-500 text-white" : active ? "bg-white text-[#5B4BF0]" : "bg-amber-400 text-ink",
                      )}
                    >
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}

function initials(name?: string) {
  return (name || "A")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("")
}

export function AppLayout({ children, user, counts }: AppLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const signOut = async () => {
    setSigningOut(true)
    try {
      await authClient.signOut()
    } finally {
      router.push("/admin/login")
      router.refresh()
    }
  }

  const totalTodo = counts ? counts.pendingPublishers + counts.pendingConversions + counts.openPayouts : 0

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col overflow-hidden bg-[#0B0A1F] text-white lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(80%_60%_at_20%_100%,rgba(108,92,255,0.35),transparent_70%)]" />
        <div className="relative flex h-[76px] shrink-0 items-center px-6">
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup />
          </Link>
          <span className="ml-2.5 rounded-full bg-[#6C5CFF]/25 px-2 py-0.5 text-[11px] font-semibold text-[#C9C2FF] ring-1 ring-inset ring-[#8B7CFF]/40">
            Admin
          </span>
        </div>
        <div className="relative flex-1 overflow-y-auto px-3 pb-4">
          <Nav counts={counts} />
        </div>
        <div className="relative space-y-1 border-t border-white/[0.07] p-3">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-3 rounded-2xl px-3.5 py-2 text-[14px] font-medium text-white/60 transition hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowUpRight className="h-[18px] w-[18px]" />
            View website
          </Link>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-[14px] font-medium text-white/60 transition hover:bg-white/[0.06] hover:text-white"
          >
            <LogOut className="h-[18px] w-[18px]" />
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-[60] bg-[#0B0A1F] lg:hidden">
        <div className="flex h-16 items-center gap-2 px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            {!open && totalTodo > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#0B0A1F]" />}
          </button>
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup />
          </Link>
          <span className="rounded-full bg-[#6C5CFF]/25 px-2 py-0.5 text-[11px] font-semibold text-[#C9C2FF] ring-1 ring-inset ring-[#8B7CFF]/40">
            Admin
          </span>
        </div>
        {open && (
          <div className="h-[calc(100dvh-64px)] overflow-y-auto border-t border-white/10 bg-[#0B0A1F] px-3 pb-10 pt-4 sm:px-5">
            <AdminSearch dark onNavigate={() => setOpen(false)} />
            <div className="mt-5">
              <Nav counts={counts} onNavigate={() => setOpen(false)} large />
            </div>
            <div className="mt-5 space-y-1 border-t border-white/[0.07] pt-4">
              <Link href="/" className="flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[16px] font-medium text-white/60">
                <ArrowUpRight className="h-5 w-5" />
                View website
              </Link>
              <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-[16px] font-medium text-white/60">
                <LogOut className="h-5 w-5" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="lg:pl-[264px]">
        {/* Desktop top bar */}
        <div className="sticky top-0 z-30 hidden border-b border-ink/[0.06] bg-canvas lg:block">
          <div className="mx-auto flex h-[76px] max-w-[1400px] items-center gap-4 px-8">
            <div className="max-w-[560px] flex-1">
              <AdminSearch />
            </div>
            <div className="ml-auto flex items-center gap-3">
              {totalTodo > 0 && (
                <Link href="/dashboard" className="rounded-full bg-amber-100 px-3 py-1.5 text-[12px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                  {totalTodo} waiting on you
                </Link>
              )}
              <div className="flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 ring-1 ring-ink/[0.06]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-[12px] font-semibold text-white">
                  {initials(user?.name)}
                </span>
                <span className="leading-tight">
                  <span className="block text-[13px] font-semibold">{user?.name || "Admin"}</span>
                  <span className="block text-[11px] text-muted-foreground">{user?.email}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
        <main className="mx-auto max-w-[1400px] px-3.5 pb-16 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">{children}</main>
      </div>
    </div>
  )
}
