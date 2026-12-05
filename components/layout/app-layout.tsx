"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  Inbox,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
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
import type { Tone } from "@/components/fun/kit"
import type { AdminCounts } from "@/app/actions/admin-console"
import { cn } from "@/lib/utils"

interface AppLayoutProps {
  children: React.ReactNode
  user?: { id: string; name: string; email: string; image?: string | null }
  counts?: AdminCounts | null
}

type Item = { href: string; label: string; icon: typeof LayoutDashboard; badge?: keyof AdminCounts; exact?: boolean }

const GROUPS: { title: string; tone: Tone; items: Item[] }[] = [
  {
    title: "Overview",
    tone: "violet",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/dashboard/statistics", label: "Statistics", icon: BarChart3 },
    ],
  },
  {
    title: "Publishers",
    tone: "candy",
    items: [
      { href: "/dashboard/affiliates", label: "Publishers", icon: Users },
      { href: "/dashboard/requests", label: "Approvals", icon: ClipboardList, badge: "pendingPublishers" },
      { href: "/dashboard/offerwalls", label: "Offerwalls", icon: LayoutGrid },
    ],
  },
  {
    title: "Offers & traffic",
    tone: "sky",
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
    tone: "mint",
    items: [
      { href: "/dashboard/payouts", label: "Payouts", icon: Wallet, badge: "openPayouts" },
      { href: "/dashboard/chargebacks", label: "Chargebacks", icon: AlertTriangle },
      { href: "/dashboard/fraud", label: "Fraud & risk", icon: ShieldAlert },
    ],
  },
  {
    title: "System",
    tone: "sun",
    items: [
      { href: "/dashboard/inbox", label: "Inbox", icon: Inbox },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
]

function isActive(pathname: string, item: Item) {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(item.href + "/")
}

/** Small spinner on a nav item while its page loads, so every tap gets instant feedback. */
function NavPending({ active }: { active: boolean }) {
  const { pending } = useLinkStatus()
  return pending ? (
    <span
      aria-hidden="true"
      className={cn(
        "ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border",
        "border-oz-brand/25 border-t-oz-brand",
      )}
    />
  ) : null
}

function Nav({ counts, onNavigate, large }: { counts?: AdminCounts | null; onNavigate?: () => void; large?: boolean }) {
  const pathname = usePathname() || ""
  return (
    <nav aria-label="Admin" className="space-y-5">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-2.5 pb-1.5 text-[12px] font-medium text-oz-faint">{group.title}</p>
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
                    "group flex items-center gap-2.5 rounded-lg px-2.5 font-medium transition-colors duration-150",
                    large ? "py-2.5 text-[15.5px]" : "py-[7px] text-[14px]",
                    active ? "bg-oz-brand-soft text-oz-brand-ink" : "text-oz-body hover:bg-oz-soft-2 hover:text-oz-ink",
                  )}
                >
                  <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-oz-brand-text" : "text-oz-faint group-hover:text-oz-muted")} />
                  <span className="truncate">{item.label}</span>
                  <NavPending active={active} />
                  {count > 0 && (
                    <span
                      className={cn(
                        "ml-auto min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11.5px] font-medium tabular-nums",
                        item.badge === "networkErrors" ? "bg-oz-bad-soft text-oz-bad" : "bg-oz-soft-2 text-oz-body",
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

function AdminBadge() {
  return (
    <span className="rounded-md border border-oz-line bg-oz-soft px-1.5 py-0.5 text-[11px] font-medium text-oz-muted">Admin</span>
  )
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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-oz-line bg-oz-surface lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup tone="dark" />
          </Link>
          <AdminBadge />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-1">
          <Nav counts={counts} />
        </div>
        <div className="space-y-2 border-t border-oz-line p-3">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-oz-ink text-[13px] font-semibold text-oz-on-ink">
              {initials(user?.name)}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13.5px] font-medium">{user?.name || "Admin"}</span>
              <span className="block truncate text-[12px] text-oz-muted">{user?.email}</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-oz-line py-2 text-[13px] font-medium text-oz-body transition hover:bg-oz-soft hover:text-oz-ink"
            >
              <ArrowUpRight className="h-4 w-4" />
              Website
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-oz-line py-2 text-[13px] font-medium text-oz-body transition hover:bg-oz-bad-soft hover:text-oz-bad"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? "..." : "Sign out"}
            </button>
          </div>
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-[60] border-b border-oz-line bg-oz-surface/95 backdrop-blur lg:hidden">
        <div className="flex h-16 items-center gap-2.5 px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-oz-line bg-oz-surface text-oz-ink transition hover:bg-oz-soft"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            {!open && totalTodo > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-oz-brand ring-2 ring-white" />}
          </button>
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup tone="dark" />
          </Link>
          <AdminBadge />
        </div>
        {open && (
          <div className="h-[calc(100dvh-64px)] overflow-y-auto bg-oz-surface px-3 pb-10 pt-4 sm:px-5">
            <AdminSearch onNavigate={() => setOpen(false)} />
            <div className="mt-5">
              <Nav counts={counts} onNavigate={() => setOpen(false)} large />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-oz-line pt-4">
              <Link href="/" className="flex items-center justify-center gap-2 rounded-lg border border-oz-line py-3 text-[15px] font-medium text-oz-body">
                <ArrowUpRight className="h-5 w-5" />
                Website
              </Link>
              <button type="button" onClick={signOut} className="flex items-center justify-center gap-2 rounded-lg border border-oz-line py-3 text-[15px] font-medium text-oz-body">
                <LogOut className="h-5 w-5" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="lg:pl-[256px]">
        {/* Desktop top bar */}
        <div className="sticky top-0 z-30 hidden border-b border-oz-line bg-oz-surface/90 backdrop-blur lg:block">
          <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-8">
            <div className="max-w-[560px] flex-1">
              <AdminSearch />
            </div>
            <div className="ml-auto flex items-center gap-3">
              {totalTodo > 0 ? (
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-lg border border-oz-line bg-oz-surface px-3 py-1.5 text-[13px] font-medium text-oz-body transition hover:bg-oz-soft"
                >
                  <Bell className="h-4 w-4" />
                  {totalTodo} waiting on you
                </Link>
              ) : (
                <span className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium text-oz-good">
                  <CheckCircle className="h-4 w-4" />
                  All caught up
                </span>
              )}
            </div>
          </div>
        </div>
        <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">{children}</main>
      </div>
    </div>
  )
}
