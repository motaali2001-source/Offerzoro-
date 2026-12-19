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

/** On wide screens only; also in the account menu and on Home. */
const REWARDS: Tab = { href: "/publisher/rewards", label: "Rewards", icon: Trophy, match: (p) => p.startsWith("/publisher/rewards") }

const ACCOUNT_LINKS = [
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
        "flex items-center justify-center rounded-full bg-[linear-gradient(145deg,#D9C29A,#A88A5A)] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]",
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

/**
 * Publisher navigation: a frosted top bar with tabs on computers, and on
 * phones a floating dock at the bottom plus an account sheet behind the
 * avatar.
 */
export function PublisherNav({ name, email, publisherId, balance: initialBalance }: NavProps) {
  const pathname = usePathname()
  const router = useRouter()
  const balance = useLiveBalance(initialBalance)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => setSheetOpen(false), [pathname])

  const desktopTabs = [...TABS, REWARDS]

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#000000]/80 backdrop-blur-xl supports-[backdrop-filter]:bg-[#000000]/60">
        <div className="mx-auto flex h-16 w-full max-w-[1180px] items-center gap-3 px-4 sm:px-6">
          <Link href="/publisher" aria-label="Publisher home" className="shrink-0">
            <BrandLockup tone="light" />
          </Link>

          <nav aria-label="Publisher" className="ml-6 hidden items-center gap-0.5 lg:flex">
            {desktopTabs.map((tab) => {
              const active = tab.match(pathname)
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-16 items-center gap-2 px-3 text-[14.5px] font-medium transition-colors",
                    active
                      ? "text-[#F2EEE6] after:absolute after:bottom-[12px] after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-[#D9C29A]"
                      : "text-white/55 hover:text-white",
                    // Rewards is also in the account menu; its tab only shows on wide screens.
                    tab === REWARDS && "hidden xl:flex",
                  )}
                >
                  <TabIcon icon={tab.icon} className={cn("h-[17px] w-[17px]", active ? "text-[#F3E6C8]" : "text-white/40")} />
                  {tab.label}
                </Link>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <QuickSearch />
            <NotificationBell />
            <Link
              href="/publisher/payments"
              className="hidden items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] py-1 pl-1 pr-3 text-[13px] text-white/80 transition-colors hover:border-white/[0.16] hover:text-white sm:flex"
              aria-label={`Wallet: ${formatMoney(balance)} available`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pz/20 text-pz-soft">
                <Wallet className="h-3.5 w-3.5" />
              </span>
              <span className="font-display text-[21px] leading-none tabular-nums text-[#F3E6C8]">{formatMoney(balance)}</span>
            </Link>

            {/* Computer: dropdown */}
            <div className="hidden lg:block">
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
                <DropdownMenuContent align="end" className="w-[280px] rounded-2xl border-white/10 bg-[#111114] p-2">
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
                <button type="button" className="rounded-full lg:hidden" aria-label="Account menu">
                  <Avatar name={name} className="h-9 w-9 text-[14px] ring-2 ring-white/10" />
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="gap-0 rounded-t-[28px] border-white/10 bg-[#0A0A0C] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
                <span aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
                <SheetTitle className="sr-only">Account</SheetTitle>
                <AccountCard name={name} email={email} publisherId={publisherId} />
                <div className="mt-5 grid grid-cols-2 gap-2">
                  {ACCOUNT_LINKS.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-[14px] font-medium text-white/85"
                    >
                      <l.icon className="h-[18px] w-[18px] text-[#F3E6C8]" />
                      {l.label}
                    </Link>
                  ))}
                  <a
                    href={SUPPORT_HREF}
                    className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-[14px] font-medium text-white/85"
                  >
                    <LifeBuoy className="h-[18px] w-[18px] text-[#F3E6C8]" />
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
        className="fixed inset-x-3 z-50 lg:hidden"
        style={{ bottom: "max(10px, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto grid max-w-[460px] grid-cols-5 gap-1 rounded-[26px] border border-white/10 bg-[#0A0A0C]/90 p-1.5 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl">
          {TABS.map((tab) => {
            const active = tab.match(pathname)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex select-none flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-medium transition-colors",
                  active ? "bg-white/[0.08] text-white" : "text-white/45 active:text-white/80",
                )}
              >
                <TabIcon icon={tab.icon} className={cn("h-[19px] w-[19px]", active && "text-[#F3E6C8]")} />
                {tab.short ?? tab.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
