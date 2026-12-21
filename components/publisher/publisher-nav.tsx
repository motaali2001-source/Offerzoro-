"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  Gift,
  House,
  LayoutGrid,
  LifeBuoy,
  Link2,
  Target,
  ShieldCheck,
  Undo2,
  LogOut,
  Trophy,
  UserRound,
  Users,
  Wallet,
  Webhook,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { authClient } from "@/lib/auth-client"
import { NotificationBell } from "@/components/publisher/notification-bell"
import { QuickSearch } from "@/components/publisher/quick-search"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

export const SUPPORT_HREF = `mailto:support@offerzoro.com?subject=${encodeURIComponent("OfferZoro publisher support")}`

type Tab = { href: string; label: string; short?: string; icon: typeof House; match: (p: string) => boolean }

const TABS: Tab[] = [
  { href: "/publisher", label: "Home", icon: House, match: (p) => p === "/publisher" },
  { href: "/publisher/offers", label: "Offers", icon: Gift, match: (p) => p.startsWith("/publisher/offers") || p.startsWith("/publisher/smart-link") },
  { href: "/publisher/offerwall", label: "Offerwalls", short: "Walls", icon: LayoutGrid, match: (p) => p.startsWith("/publisher/offerwall") },
  {
    href: "/publisher/statistics",
    label: "Reports",
    icon: BarChart3,
    match: (p) => p.startsWith("/publisher/statistics") || p.startsWith("/publisher/conversions") || p.startsWith("/publisher/quality") || p.startsWith("/publisher/reversals"),
  },
  {
    href: "/publisher/payments",
    label: "Wallet",
    icon: Wallet,
    match: (p) => p.startsWith("/publisher/payments") || p.startsWith("/publisher/payouts"),
  },
]

type RailItem = Pick<Tab, "href" | "icon" | "label">
const GROUPS: { title: string; items: RailItem[] }[] = [
  { title: "Workspace", items: [
    { href: "/publisher", label: "Overview", icon: House },
    { href: "/publisher/offers", label: "Offers", icon: Gift },
    { href: "/publisher/offerwall", label: "Offerwalls", icon: LayoutGrid },
    { href: "/publisher/smart-link", label: "Smart link", icon: Link2 },
    { href: "/publisher/postbacks", label: "Postbacks", icon: Webhook },
  ] },
  { title: "Performance", items: [
    { href: "/publisher/statistics", label: "Reports", icon: BarChart3 },
    { href: "/publisher/conversions", label: "Conversions", icon: Target },
    { href: "/publisher/quality", label: "Traffic quality", icon: ShieldCheck },
    { href: "/publisher/reversals", label: "Reversals", icon: Undo2 },
  ] },
  { title: "Account", items: [
    { href: "/publisher/payments", label: "Payments", icon: Wallet },
    { href: "/publisher/rewards", label: "Rewards", icon: Trophy },
    { href: "/publisher/rewards/invite", label: "Invite & earn", icon: Users },
    { href: "/publisher/profile", label: "Profile", icon: UserRound },
  ] },
]

const RAIL_ITEMS = [...GROUPS.flatMap((group) => group.items), { href: "/publisher/support", label: "Support", icon: LifeBuoy }]

function PublisherRail({ current }: { current?: RailItem }) {
  return (
    <aside className="oz-rail fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col xl:flex">
      <Link href="/publisher" aria-label="Publisher home" className="flex h-[72px] shrink-0 items-center px-6">
        <BrandLockup tone="light" />
      </Link>
      <nav aria-label="Publisher" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {GROUPS.map(({ title, items }) => (
          <div key={title}>
            <p className="oz-group">{title}</p>
            {items.map((item) => (
              <Link key={item.href} href={item.href} aria-current={item === current ? "page" : undefined}
                className="oz-nav-link">
                <TabIcon icon={item.icon} className="size-[18px]" /> {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-3">
        <Link className="oz-nav-link" href="/docs"><BookOpen size={17} />Integration docs</Link>
        <Link className="oz-nav-link" href="/publisher/support" aria-current={current?.href === "/publisher/support" ? "page" : undefined}>
          <LifeBuoy size={17} />Support
        </Link>
      </div>
    </aside>
  )
}

const ACCOUNT_LINKS = [
  { href: "/publisher/smart-link", label: "Smart link", icon: Link2 },
  { href: "/publisher/support", label: "Support chat", icon: LifeBuoy },
  { href: "/publisher/rewards", label: "Rewards", icon: Trophy },
  { href: "/publisher/rewards/invite", label: "Invite & earn", icon: Users },
  { href: "/publisher/profile", label: "Profile", icon: UserRound },
  { href: "/publisher/postbacks", label: "Postbacks", icon: Webhook },
  { href: "/docs", label: "Integration docs", icon: BookOpen },
]

type NavProps = { name: string; email: string; publisherId: string; balance: number }

/** Spinner shown on a tab while its page loads. */
function TabIcon({ icon: Icon, className }: { icon: typeof House; className?: string }) {
  const { pending } = useLinkStatus()
  return pending ? (
    <span aria-hidden="true" className="h-[18px] w-[18px] animate-spin rounded-full border-[1.5px] border-white/20 border-t-white" />
  ) : (
    <Icon className={className} />
  )
}

function useLiveBalance(initial: number) {
  const [balance, setBalance] = useState(initial)
  useEffect(() => setBalance(initial), [initial])
  useEffect(() => {
    const onStats = (e: Event) => {
      const d = (e as CustomEvent).detail
      if (d && typeof d.balance === "number") setBalance(d.balance)
    }
    window.addEventListener("statsUpdated", onStats)
    return () => window.removeEventListener("statsUpdated", onStats)
  }, [])
  return balance
}

async function signOut(router: ReturnType<typeof useRouter>) {
  try {
    await authClient.signOut()
    router.push("/")
    router.refresh()
  } catch {
    window.location.href = "/"
  }
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center rounded-full bg-[linear-gradient(145deg,#8E73FF,#4B2FE0)] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]",
        className,
      )}
    >
      {(name.trim()[0] || "P").toUpperCase()}
    </span>
  )
}

function AccountCard({ name, email, publisherId }: Omit<NavProps, "balance">) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} className="h-11 w-11 text-[16px]" />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold text-white">{name}</p>
        <p className="truncate text-[12.5px] text-white/50">{email}</p>
        <p className="mt-0.5 text-[11.5px] text-white/35">Publisher #{publisherId}</p>
      </div>
    </div>
  )
}

export function PublisherNav({ name, email, publisherId, balance: initialBalance }: NavProps) {
  const pathname = usePathname()
  const router = useRouter()
  const balance = useLiveBalance(initialBalance)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => setSheetOpen(false), [pathname])

  const current = RAIL_ITEMS.find((item) => item.href === pathname)
    ?? RAIL_ITEMS.find((item) => item.href !== "/publisher" && pathname.startsWith(item.href + "/"))

  return (
    <>
      <PublisherRail current={current} />
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0c0d19]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-2 px-4 sm:px-6 xl:h-[72px] xl:px-8">
          <Link href="/publisher" aria-label="Publisher home" className="shrink-0 xl:hidden">
            <BrandLockup tone="light" />
          </Link>
          <div className="hidden items-center gap-3 text-sm text-oz-muted xl:flex">
            Publisher <span aria-hidden="true" className="text-white/35">/</span>
            <span className="font-medium text-white">{current?.label ?? "Workspace"}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <QuickSearch />
            <NotificationBell />
            <Link
              href="/publisher/payments"
              className="hidden items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] py-1 pl-1 pr-3 text-[13px] text-white/80 transition-colors hover:border-white/[0.16] hover:text-white sm:flex"
              aria-label={`Wallet: ${formatMoney(balance)} available`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#7C5CFF]/20 text-[#C2B6FF]">
                <Wallet className="h-3.5 w-3.5" />
              </span>
              <span className="font-semibold tabular-nums text-white">{formatMoney(balance)}</span>
            </Link>

            {/* Computer: dropdown */}
            <div className="hidden xl:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] p-1 pr-2 text-white/60 transition-colors hover:text-white"
                    aria-label="Account menu"
                  >
                    <Avatar name={name} className="h-7 w-7 text-[12.5px]" />
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[280px] rounded-2xl border-white/10 bg-[#11121A] p-2">
                  <div className="p-2">
                    <AccountCard name={name} email={email} publisherId={publisherId} />
                  </div>
                  <DropdownMenuSeparator className="bg-white/[0.07]" />
                  {ACCOUNT_LINKS.map((l) => (
                    <DropdownMenuItem key={l.href} asChild className="rounded-xl px-2.5 py-2 text-[14px] text-white/80 focus:bg-white/[0.06] focus:text-white">
                      <Link href={l.href}>
                        <l.icon className="h-4 w-4 text-white/45" />
                        {l.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2 text-[14px] text-white/80 focus:bg-white/[0.06] focus:text-white">
                    <a href={SUPPORT_HREF}>
                      <LifeBuoy className="h-4 w-4 text-white/45" />
                      Email support
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-white/[0.07]" />
                  <DropdownMenuItem
                    onSelect={() => signOut(router)}
                    className="rounded-xl px-2.5 py-2 text-[14px] text-[#FF8080] focus:bg-[#EF4444]/10 focus:text-[#FF9A9A]"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Phone: bottom sheet */}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <button type="button" className="rounded-full xl:hidden" aria-label="Account menu">
                  <Avatar name={name} className="h-9 w-9 text-[14px] ring-2 ring-white/10" />
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-[28px] border-white/10 bg-[#0E0F17] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 xl:hidden">
                <span aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
                <SheetTitle className="sr-only">Account</SheetTitle>
                <AccountCard name={name} email={email} publisherId={publisherId} />
                <div className="mt-5 grid gap-2 min-[360px]:grid-cols-2">
                  {ACCOUNT_LINKS.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-[14px] font-medium text-white/85"
                    >
                      <l.icon className="h-[18px] w-[18px] text-[#B2A4FF]" />
                      {l.label}
                    </Link>
                  ))}
                  <a
                    href={SUPPORT_HREF}
                    className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-[14px] font-medium text-white/85"
                  >
                    <LifeBuoy className="h-[18px] w-[18px] text-[#B2A4FF]" />
                    Support
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => signOut(router)}
                  className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#EF4444]/25 bg-[#EF4444]/[0.08] text-[14.5px] font-medium text-[#FF8080]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Phone dock */}
      <nav
        aria-label="Publisher"
        className="fixed inset-x-3 z-50 xl:hidden"
        style={{ bottom: "max(10px, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto grid max-w-[460px] grid-cols-5 gap-1 rounded-[26px] border border-white/10 bg-[#0E0F17]/90 p-1.5 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl">
          {TABS.map((tab) => {
            const active = tab.match(pathname)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex select-none flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-medium transition-colors",
                  active ? "bg-[#7c5cff]/25 text-white" : "text-white/70 active:text-white/90",
                )}
              >
                <TabIcon icon={tab.icon} className={cn("h-[19px] w-[19px]", active && "text-[#B2A4FF]")} />
                {tab.short ?? tab.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
