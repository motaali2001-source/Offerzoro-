"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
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
import { TONES, type Tone } from "@/components/fun/kit"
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
      { href: "/dashboard", label: "Command center", icon: LayoutDashboard, exact: true },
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
    items: [{ href: "/dashboard/settings", label: "Settings", icon: Settings }],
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
        "ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2",
        active ? "border-white/30 border-t-white" : "border-[#6A4CFF]/25 border-t-[#6A4CFF]",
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
          <p className="px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#1C1442]/35">{group.title}</p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const active = isActive(pathname, item)
              const count = item.badge && counts ? counts[item.badge] : 0
              const Icon = item.icon
              const tone = TONES[group.tone]
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl px-2 font-bold transition-[background-color,color,transform,box-shadow] duration-150 active:translate-y-[1px]",
                    large ? "py-2.5 text-[16px]" : "py-[7px] text-[14px]",
                    active
                      ? "bg-[linear-gradient(135deg,#7C5CFF,#6A4CFF)] text-white shadow-[0_4px_0_#4527D6]"
                      : "text-[#1C1442]/75 hover:bg-[#F5F2FF] hover:text-[#1C1442]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition",
                      active ? "bg-white/20 text-white" : cn(tone.soft, tone.text, "group-hover:scale-105"),
                    )}
                  >
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <span className="truncate">{item.label}</span>
                  <NavPending active={active} />
                  {count > 0 && (
                    <span
                      className={cn(
                        "ml-auto min-w-6 rounded-full px-2 py-0.5 text-center text-[11px] font-extrabold tabular-nums",
                        item.badge === "networkErrors"
                          ? "bg-[#F43F5E] text-white"
                          : active
                            ? "bg-white text-[#5537EE]"
                            : "bg-[#FFC024] text-[#4A2E00] shadow-[0_2px_0_#D98E00]",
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
    <span className="rounded-full bg-[#FFE3F1] px-2 py-0.5 text-[11px] font-extrabold text-[#B5156A] shadow-[0_2px_0_#FFC2DF]">Admin</span>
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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col border-r-2 border-[#EEE9FD] bg-white lg:flex">
        <div className="flex h-[76px] shrink-0 items-center gap-2.5 px-5">
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup tone="dark" />
          </Link>
          <AdminBadge />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-1">
          <Nav counts={counts} />
        </div>
        <div className="space-y-2 border-t-2 border-[#EEE9FD] p-3">
          <div className="flex items-center gap-3 rounded-2xl bg-[#F7F4FF] p-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full fun-gradient font-display text-[15px] font-semibold text-white shadow-[0_3px_0_#A12A86]">
              {initials(user?.name)}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] font-extrabold">{user?.name || "Admin"}</span>
              <span className="block truncate text-[12px] font-semibold text-[#6B6589]">{user?.email}</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#EEE9FD] py-2 text-[13px] font-extrabold text-[#1C1442]/70 transition hover:bg-[#F8F6FF] hover:text-[#1C1442]"
            >
              <ArrowUpRight className="h-4 w-4" />
              Website
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#EEE9FD] py-2 text-[13px] font-extrabold text-[#1C1442]/70 transition hover:bg-[#FFF1F4] hover:text-[#C0123C]"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? "..." : "Sign out"}
            </button>
          </div>
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-[60] border-b-2 border-[#EEE9FD] bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-16 items-center gap-2.5 px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6A4CFF] text-white shadow-[0_3px_0_#4527D6] transition active:translate-y-[2px] active:shadow-[0_1px_0_#4527D6]"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            {!open && totalTodo > 0 && <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-[#FFC024] ring-2 ring-white" />}
          </button>
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup tone="dark" />
          </Link>
          <AdminBadge />
        </div>
        {open && (
          <div className="h-[calc(100dvh-64px)] overflow-y-auto bg-white px-3 pb-10 pt-4 sm:px-5">
            <AdminSearch onNavigate={() => setOpen(false)} />
            <div className="mt-5">
              <Nav counts={counts} onNavigate={() => setOpen(false)} large />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 border-t-2 border-[#EEE9FD] pt-4">
              <Link href="/" className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#EEE9FD] py-3 text-[15px] font-extrabold text-[#1C1442]/75">
                <ArrowUpRight className="h-5 w-5" />
                Website
              </Link>
              <button type="button" onClick={signOut} className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#EEE9FD] py-3 text-[15px] font-extrabold text-[#1C1442]/75">
                <LogOut className="h-5 w-5" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="lg:pl-[272px]">
        {/* Desktop top bar */}
        <div className="sticky top-0 z-30 hidden border-b-2 border-[#EEE9FD] bg-canvas/90 backdrop-blur lg:block">
          <div className="mx-auto flex h-[76px] max-w-[1400px] items-center gap-4 px-8">
            <div className="max-w-[560px] flex-1">
              <AdminSearch />
            </div>
            <div className="ml-auto flex items-center gap-3">
              {totalTodo > 0 ? (
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-full bg-[#FFF3C4] px-3.5 py-2 text-[13px] font-extrabold text-[#7A4B00] shadow-[0_3px_0_#F5D98A] transition active:translate-y-[2px] active:shadow-none"
                >
                  <Bell className="h-4 w-4" />
                  {totalTodo} waiting on you
                </Link>
              ) : (
                <span className="flex items-center gap-2 rounded-full bg-[#DCFBEF] px-3.5 py-2 text-[13px] font-extrabold text-[#067A55]">
                  <CheckCircle className="h-4 w-4" />
                  All caught up
                </span>
              )}
            </div>
          </div>
        </div>
        <main className="mx-auto max-w-[1400px] px-3.5 pb-16 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">{children}</main>
      </div>
    </div>
  )
}
