"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle,
  ChevronDown,
  Gift,
  History,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  MessagesSquare,
  Network,
  FileText,
  Plus,
  Send,
  Settings,
  ShieldAlert,
  Trophy,
  Undo2,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  Webhook,
  FileUp,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { authClient } from "@/lib/auth-client"
import { BrandLockup } from "@/components/home/brand"
import { AdminSearch } from "@/components/admin/admin-search"
import { InviteDialog, RoleChip } from "@/components/admin/team-manager"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { AdminCounts } from "@/app/actions/admin-console"
import { setMyAvailability } from "@/app/actions/team"
import { AREA_ACCESS, PERMISSIONS, type Area, type Permission, type Team } from "@/lib/ops/teams"
import { cn } from "@/lib/utils"

export interface ShellCounts extends AdminCounts {
  supportWaiting: number
}

interface AppLayoutProps {
  children: React.ReactNode
  user?: { id: string; name: string; email: string; image?: string | null }
  counts?: AdminCounts | null
  me: { team: Team; available: boolean }
  /** Which newer pages exist (menu items appear as they ship). */
  features?: { support?: boolean; announcements?: boolean }
}

type Item = { href: string; label: string; icon: typeof LayoutDashboard; badge?: keyof ShellCounts; exact?: boolean; area: Area; feature?: "support" | "announcements" }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true, area: "overview" },
      { href: "/dashboard/statistics", label: "Reports", icon: BarChart3, area: "reports" },
    ],
  },
  {
    title: "Publishers",
    items: [
      { href: "/dashboard/affiliates", label: "Publishers", icon: Users, badge: "pendingPublishers", area: "publishers" },
      { href: "/dashboard/support", label: "Support chats", icon: MessagesSquare, badge: "supportWaiting", area: "support", feature: "support" },
      { href: "/dashboard/offerwalls", label: "Offerwalls", icon: LayoutGrid, badge: "wallsWaiting", area: "offerwalls" },
      { href: "/dashboard/programs", label: "Levels & referrals", icon: Trophy, area: "programs" },
      { href: "/dashboard/announcements", label: "Announcements", icon: Megaphone, area: "announcements", feature: "announcements" },
    ],
  },
  {
    title: "Offers & tracking",
    items: [
      { href: "/dashboard/offers", label: "Offers", icon: Gift, area: "offers" },
      { href: "/dashboard/networks", label: "Networks", icon: Network, badge: "networkErrors", area: "networks" },
      { href: "/dashboard/conversions", label: "Conversions", icon: CheckCircle, badge: "pendingConversions", area: "conversions" },
      { href: "/dashboard/postbacks", label: "Postbacks", icon: Webhook, badge: "failedPostbacks", area: "postbacks" },
      { href: "/dashboard/missing-postbacks", label: "Missing postbacks", icon: FileUp, area: "postbacks" },
    ],
  },
  {
    title: "Money & risk",
    items: [
      { href: "/dashboard/payouts", label: "Payouts", icon: Wallet, badge: "openPayouts", area: "payouts" },
      { href: "/dashboard/invoices", label: "Invoices", icon: FileText, area: "payouts" },
      { href: "/dashboard/reversals", label: "Reversals", icon: Undo2, badge: "reversalAlerts", area: "fraud" },
      { href: "/dashboard/fraud", label: "Fraud & risk", icon: ShieldAlert, area: "fraud" },
    ],
  },
  {
    title: "Admin",
    items: [
      { href: "/dashboard/team", label: "Team", icon: UsersRound, area: "team" },
      { href: "/dashboard/activity", label: "Activity log", icon: History, area: "activity" },
      { href: "/dashboard/inbox", label: "Inbox", icon: Inbox, area: "inbox" },
      { href: "/dashboard/settings", label: "Settings", icon: Settings, area: "settings" },
    ],
  },
]

const BAD_BADGES = new Set<keyof ShellCounts>(["networkErrors", "failedPostbacks", "reversalAlerts"])

function isActive(pathname: string, item: Item) {
  if (item.exact) return pathname === item.href
  return pathname === item.href || pathname.startsWith(item.href + "/")
}

function NavPending() {
  const { pending } = useLinkStatus()
  return pending ? <span aria-hidden="true" className="ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border border-[#5B3DF5]/25 border-t-[#5B3DF5]" /> : null
}

function Nav({
  counts,
  team,
  features,
  onNavigate,
  large,
}: {
  counts: ShellCounts | null
  team: Team
  features: AppLayoutProps["features"]
  onNavigate?: () => void
  large?: boolean
}) {
  const pathname = usePathname() || ""
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => AREA_ACCESS[i.area].includes(team) && (!i.feature || features?.[i.feature])),
  })).filter((g) => g.items.length > 0)

  return (
    <nav aria-label="Admin" className="space-y-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9A9FB2]">{group.title}</p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item)
              const count = item.badge && counts ? Number(counts[item.badge] ?? 0) : 0
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-[10px] px-3 font-medium transition-colors duration-150",
                    large ? "py-2.5 text-[15.5px]" : "py-[7px] text-[14px]",
                    active ? "bg-[#F2F0FF] text-[#3B22C9]" : "text-[#3D4152] hover:bg-[#F4F5F8] hover:text-[#0F1222]",
                  )}
                >
                  {active && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-[#5B3DF5]" />}
                  <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-[#5B3DF5]" : "text-[#9A9FB2] group-hover:text-[#5F6479]")} />
                  <span className="truncate">{item.label}</span>
                  <NavPending />
                  {count > 0 && (
                    <span
                      className={cn(
                        "ml-auto min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums",
                        BAD_BADGES.has(item.badge!) ? "bg-[#FDECEC] text-[#C2272D]" : active ? "bg-[#5B3DF5] text-white" : "bg-[#EEF0F5] text-[#3D4152]",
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

function Avatar({ name, size = 36 }: { name?: string; size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#5B3DF5] to-[#9B7BFF] text-[13px] font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25)]"
    >
      {initials(name)}
    </span>
  )
}

/** Online for chats or away; new chats only go to admins who are online. */
function AvailabilitySwitch({ available, onChange, compact }: { available: boolean; onChange: (v: boolean) => void; compact?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={available}
      onClick={() => onChange(!available)}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg text-left transition-colors",
        compact ? "px-2.5 py-1.5 hover:bg-[#F4F5F8]" : "px-3 py-2 hover:bg-[#F4F5F8]",
      )}
    >
      <span className={cn("h-2 w-2 shrink-0 rounded-full", available ? "bg-[#12B76A] shadow-[0_0_0_3px_rgba(18,183,106,0.18)]" : "bg-[#F79009]")} />
      <span className="min-w-0 flex-1 text-[12.5px] font-medium text-[#3D4152]">{available ? "Available for chats" : "Away"}</span>
      <span className={cn("relative h-[18px] w-8 shrink-0 rounded-full transition-colors", available ? "bg-[#12B76A]" : "bg-[#D3D7E1]")}>
        <span className={cn("absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all", available ? "left-[16px]" : "left-[2px]")} />
      </span>
    </button>
  )
}

function QuickActions({ team, onInvite, features }: { team: Team; onInvite: () => void; features: AppLayoutProps["features"] }) {
  const router = useRouter()
  const can = (p: Permission) => PERMISSIONS[p].includes(team)
  const items = [
    can("team.manage") && { label: "Invite an admin", icon: UserPlus, run: onInvite },
    features?.support && { label: "Message a publisher", icon: Send, run: () => router.push("/dashboard/support?new=1") },
    features?.announcements && can("announcements.manage") && { label: "New announcement", icon: Megaphone, run: () => router.push("/dashboard/announcements?new=1") },
    can("payouts.manage") && { label: "Run payouts now", icon: Wallet, run: () => router.push("/dashboard/payouts?run=1") },
  ].filter(Boolean) as { label: string; icon: typeof Plus; run: () => void }[]
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0F1222] px-3 text-[13px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(15,18,34,0.6)] transition hover:bg-[#262A3D]"
        >
          <Plus className="h-4 w-4" /> New <ChevronDown className="h-3.5 w-3.5 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map((i) => (
          <DropdownMenuItem key={i.label} onSelect={i.run}>
            <i.icon className="h-4 w-4" /> {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppLayout({ children, user, counts: initialCounts, me, features = {} }: AppLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [available, setAvailable] = useState(me.available)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [supportWaiting, setSupportWaiting] = useState(0)
  const [, start] = useTransition()

  const counts: ShellCounts | null = initialCounts ? { ...initialCounts, supportWaiting } : null

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  // Presence: tells the chat router you're here, and brings back the chat badge.
  const beat = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/presence", { method: "POST" })
      if (res.ok) {
        const data = (await res.json()) as { supportWaiting?: number }
        setSupportWaiting(Number(data.supportWaiting ?? 0))
      }
    } catch {
      /* offline for a moment */
    }
  }, [])
  useEffect(() => {
    beat()
    const t = setInterval(() => {
      if (document.visibilityState === "visible") beat()
    }, 45_000)
    return () => clearInterval(t)
  }, [beat])

  const toggleAvailable = (v: boolean) => {
    setAvailable(v)
    start(async () => {
      try {
        await setMyAvailability(v)
        toast.success(v ? "You're available. New chats can come to you." : "You're away. New chats go to your teammates.")
      } catch {
        setAvailable(!v)
        toast.error("Couldn't change your status")
      }
    })
  }

  const signOut = async () => {
    setSigningOut(true)
    try {
      await authClient.signOut()
    } finally {
      router.push("/admin/login")
      router.refresh()
    }
  }

  const totalTodo = counts ? counts.pendingPublishers + counts.pendingConversions + counts.openPayouts + supportWaiting : 0

  return (
    <div className="admin-console min-h-screen bg-[#F5F6FA] font-sans text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-[#E9EBF1] bg-white lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup tone="dark" />
          </Link>
          <span className="rounded-md bg-[#0F1222] px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-white">Admin</span>
        </div>
        <div className="mx-3 mb-3 rounded-xl border border-[#ECEEF3] bg-gradient-to-b from-[#FBFBFD] to-[#F6F7FA] p-1.5">
          <div className="flex items-center gap-2.5 px-1.5 py-1.5">
            <Avatar name={user?.name} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13.5px] font-semibold text-[#0F1222]">{user?.name || "Admin"}</span>
              <span className="mt-0.5 block">
                <RoleChip team={me.team} />
              </span>
            </span>
          </div>
          <AvailabilitySwitch available={available} onChange={toggleAvailable} compact />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <Nav counts={counts} team={me.team} features={features} />
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-[#E9EBF1] p-3">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E7EE] py-2 text-[13px] font-medium text-[#3D4152] transition hover:bg-[#F7F8FA] hover:text-[#0F1222]"
          >
            <ArrowUpRight className="h-4 w-4" /> Website
          </Link>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E4E7EE] py-2 text-[13px] font-medium text-[#3D4152] transition hover:bg-[#FDECEC] hover:text-[#C2272D]"
          >
            <LogOut className="h-4 w-4" /> {signingOut ? "..." : "Sign out"}
          </button>
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-[60] border-b border-[#E9EBF1] bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-16 items-center gap-2.5 px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E7EE] bg-white text-[#0F1222] transition hover:bg-[#F7F8FA]"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            {!open && totalTodo > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#5B3DF5] ring-2 ring-white" />}
          </button>
          <Link href="/dashboard" aria-label="Admin home">
            <BrandLockup tone="dark" />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {features.support && (
              <Link href="/dashboard/support" aria-label="Support chats" className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E7EE] text-[#3D4152]">
                <MessagesSquare className="h-5 w-5" />
                {supportWaiting > 0 && (
                  <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-[#5B3DF5] px-1 text-center text-[10.5px] font-semibold leading-[18px] text-white">{supportWaiting}</span>
                )}
              </Link>
            )}
          </div>
        </div>
        {open && (
          <div className="h-[calc(100dvh-64px)] overflow-y-auto bg-white px-3 pb-10 pt-4 sm:px-5">
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-[#ECEEF3] bg-[#FAFBFC] p-3">
              <Avatar name={user?.name} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-[#0F1222]">{user?.name || "Admin"}</span>
                <RoleChip team={me.team} />
              </span>
            </div>
            <AvailabilitySwitch available={available} onChange={toggleAvailable} />
            <div className="mt-3">
              <AdminSearch onNavigate={() => setOpen(false)} />
            </div>
            <div className="mt-5">
              <Nav counts={counts} team={me.team} features={features} onNavigate={() => setOpen(false)} large />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#E9EBF1] pt-4">
              <Link href="/" className="flex items-center justify-center gap-2 rounded-lg border border-[#E4E7EE] py-3 text-[15px] font-medium text-[#3D4152]">
                <ArrowUpRight className="h-5 w-5" /> Website
              </Link>
              <button type="button" onClick={signOut} className="flex items-center justify-center gap-2 rounded-lg border border-[#E4E7EE] py-3 text-[15px] font-medium text-[#3D4152]">
                <LogOut className="h-5 w-5" /> Sign out
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="lg:pl-[264px]">
        {/* Desktop top bar */}
        <div className="sticky top-0 z-30 hidden border-b border-[#E9EBF1] bg-white/85 backdrop-blur-md lg:block">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-8">
            <div className="max-w-[520px] flex-1">
              <AdminSearch />
            </div>
            <div className="ml-auto flex items-center gap-2.5">
              {totalTodo > 0 ? (
                <Link
                  href="/dashboard"
                  className="flex h-9 items-center gap-2 rounded-lg border border-[#E4E7EE] bg-white px-3 text-[13px] font-medium text-[#3D4152] transition hover:bg-[#F7F8FA]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#5B3DF5]" />
                  {totalTodo} waiting on you
                </Link>
              ) : (
                <span className="flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-[#047857]">
                  <CheckCircle className="h-4 w-4" /> All caught up
                </span>
              )}
              {features.support && (
                <Link
                  href="/dashboard/support"
                  aria-label="Support chats"
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E7EE] bg-white text-[#3D4152] transition hover:bg-[#F7F8FA]"
                >
                  <MessagesSquare className="h-[18px] w-[18px]" />
                  {supportWaiting > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-[#5B3DF5] px-1 text-center text-[10.5px] font-semibold leading-[18px] text-white ring-2 ring-white">
                      {supportWaiting}
                    </span>
                  )}
                </Link>
              )}
              <QuickActions team={me.team} onInvite={() => setInviteOpen(true)} features={features} />
            </div>
          </div>
        </div>
        <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">{children}</main>
      </div>
      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </div>
  )
}
