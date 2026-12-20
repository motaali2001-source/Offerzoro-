"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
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
import { ThemeToggle, usePzTheme } from "@/components/publisher/pz-theme"
import { CountUp } from "@/components/publisher/motion"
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
    <span aria-hidden="true" className="h-[18px] w-[18px] animate-spin rounded-full border-[1.5px] border-oz-ink/20 border-t-oz-ink" />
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
        "flex items-center justify-center rounded-full bg-[linear-gradient(145deg,#D9C29A,#A88A5A)] font-semibold text-[#1A140A] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]",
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
      <Avatar name={name} className="h-11 w-11 text-[17px]" />
      <div className="min-w-0">
        <p className="truncate text-[16px] font-semibold text-oz-ink">{name}</p>
        <p className="truncate text-[13.5px] text-oz-muted">{email}</p>
        <p className="mt-0.5 text-[12.5px] text-oz-faint">Publisher #{publisherId}</p>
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
  const { theme } = usePzTheme()

  useEffect(() => setSheetOpen(false), [pathname])

  const desktopTabs = [...TABS, REWARDS]

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-oz-ink/[0.06] bg-oz-canvas/80 backdrop-blur-xl supports-[backdrop-filter]:bg-oz-canvas/60">
        <div className="mx-auto flex h-16 w-full max-w-[1180px] items-center gap-3 px-4 sm:px-6">
          <Link href="/publisher" aria-label="Publisher home" className="pz-press shrink-0">
            <BrandLockup tone={theme === "light" ? "dark" : "light"} />
          </Link>

          <nav aria-label="Publisher" className="ml-3 hidden items-center lg:flex xl:ml-5">
            {desktopTabs.map((tab) => {
              const active = tab.match(pathname)
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex h-16 items-center px-0.5 text-[15px] font-medium transition-colors",
                    active ? "text-oz-ink" : "text-oz-muted hover:text-oz-ink",
                    // Rewards is also in the account menu; its tab only shows on wide screens.
                    tab === REWARDS && "hidden xl:flex",
                  )}
                >
                  <span className="relative flex h-10 items-center gap-2 rounded-full px-2.5 transition-colors group-hover:bg-oz-ink/[0.04] xl:px-3">
                    {active && (
                      <motion.span
                        layoutId="pz-tab"
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full border border-oz-ink/[0.09] bg-oz-ink/[0.07] shadow-[inset_0_1px_0_rgb(var(--pz-tint)/0.06)]"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <TabIcon icon={tab.icon} className={cn("relative h-[17px] w-[17px]", active ? "text-pz-text" : "text-oz-faint")} />
                    <span className="relative">{tab.label}</span>
                  </span>
                </Link>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <QuickSearch />
            <ThemeToggle />
            <NotificationBell />
            <Link
              href="/publisher/payments"
              className="pz-press hidden items-center gap-2 rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.04] py-1 pl-1 pr-3.5 text-[14px] text-oz-body hover:border-pz-text/40 hover:text-oz-ink sm:flex"
              aria-label={`Wallet: ${formatMoney(balance)} available`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pz/20 text-pz-soft">
                <Wallet className="h-3.5 w-3.5" />
              </span>
              <span className="num text-[15.5px] font-semibold leading-none text-oz-ink">
                <CountUp>{formatMoney(balance)}</CountUp>
              </span>
            </Link>

            {/* Computer: dropdown */}
            <div className="hidden lg:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-full border border-oz-ink/[0.08] bg-oz-ink/[0.04] p-1 pr-2 text-oz-muted transition-colors hover:text-oz-ink"
                    aria-label="Account menu"
                  >
                    <Avatar name={name} className="h-7 w-7 text-[13.5px]" />
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[290px] rounded-2xl border-oz-ink/10 bg-popover p-2 shadow-[0_24px_60px_-20px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.9))]">
                  <div className="p-2">
                    <AccountCard name={name} email={email} publisherId={publisherId} />
                  </div>
                  <DropdownMenuSeparator className="bg-oz-ink/[0.07]" />
                  {ACCOUNT_LINKS.map((l) => (
                    <DropdownMenuItem key={l.href} asChild className="rounded-xl px-2.5 py-2 text-[15px] text-oz-body focus:bg-oz-ink/[0.06] focus:text-oz-ink">
                      <Link href={l.href}>
                        <l.icon className="h-4 w-4 text-oz-faint" />
                        {l.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2 text-[15px] text-oz-body focus:bg-oz-ink/[0.06] focus:text-oz-ink">
                    <a href={SUPPORT_HREF}>
                      <LifeBuoy className="h-4 w-4 text-oz-faint" />
                      Email support
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-oz-ink/[0.07]" />
                  <DropdownMenuItem
                    onSelect={() => signOut(router)}
                    className="rounded-xl px-2.5 py-2 text-[15px] text-oz-bad focus:bg-oz-bad/10 focus:text-oz-bad"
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
                  <Avatar name={name} className="h-9 w-9 text-[15px] ring-2 ring-oz-ink/10" />
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="gap-0 rounded-t-[28px] border-oz-ink/10 bg-oz-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
                <span aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-oz-ink/15" />
                <SheetTitle className="sr-only">Account</SheetTitle>
                <AccountCard name={name} email={email} publisherId={publisherId} />
                <div className="mt-5 grid grid-cols-2 gap-2">
                  {ACCOUNT_LINKS.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="pz-press flex items-center gap-2.5 rounded-2xl border border-oz-ink/[0.07] bg-oz-ink/[0.03] px-3.5 py-3 text-[15px] font-medium text-oz-ink"
                    >
                      <l.icon className="h-[18px] w-[18px] text-pz-soft" />
                      {l.label}
                    </Link>
                  ))}
                  <a
                    href={SUPPORT_HREF}
                    className="pz-press flex items-center gap-2.5 rounded-2xl border border-oz-ink/[0.07] bg-oz-ink/[0.03] px-3.5 py-3 text-[15px] font-medium text-oz-ink"
                  >
                    <LifeBuoy className="h-[18px] w-[18px] text-pz-soft" />
                    Support
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => signOut(router)}
                  className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-oz-bad/25 bg-oz-bad/[0.08] text-[15.5px] font-medium text-oz-bad"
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
        <div className="mx-auto grid max-w-[460px] grid-cols-5 gap-1 rounded-[26px] border border-oz-ink/10 bg-oz-surface/90 p-1.5 shadow-[0_24px_50px_-14px_rgb(var(--pz-shade)/calc(var(--pz-k)*0.95)),inset_0_1px_0_rgb(var(--pz-tint)/0.06)] backdrop-blur-xl">
          {TABS.map((tab) => {
            const active = tab.match(pathname)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "pz-press relative flex select-none flex-col items-center gap-0.5 rounded-[20px] py-2 text-[12px] font-medium",
                  active ? "text-oz-ink" : "text-oz-muted",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="pz-dock"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[20px] bg-oz-ink/[0.09]"
                    transition={{ type: "spring", stiffness: 460, damping: 38 }}
                  />
                )}
                <TabIcon icon={tab.icon} className={cn("relative h-[20px] w-[20px]", active && "text-pz-text")} />
                <span className="relative">{tab.short ?? tab.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
