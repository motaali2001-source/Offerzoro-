"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BarChart3,
  BookOpen,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Link2,
  LogOut,
  Trophy,
  UserRound,
  Users,
  Wallet,
  Webhook,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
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

type Item = { href: string; label: string; short?: string; icon: typeof Wallet; match: (p: string) => boolean }

const isReports = (p: string) =>
  p.startsWith("/publisher/statistics") || p.startsWith("/publisher/conversions") || p.startsWith("/publisher/quality") || p.startsWith("/publisher/reversals")
const isWallet = (p: string) => p.startsWith("/publisher/payments") || p.startsWith("/publisher/payouts")

/** Desktop rail: every area of the panel, each with its name under the icon. */
const RAIL: Item[] = [
  { href: "/publisher", label: "Overview", icon: LayoutDashboard, match: (p) => p === "/publisher" },
  { href: "/publisher/offers", label: "Offers", icon: Gift, match: (p) => p.startsWith("/publisher/offers") },
  { href: "/publisher/smart-link", label: "Smart link", icon: Link2, match: (p) => p.startsWith("/publisher/smart-link") },
  { href: "/publisher/offerwall", label: "Offerwalls", icon: LayoutGrid, match: (p) => p.startsWith("/publisher/offerwall") },
  { href: "/publisher/postbacks", label: "Postbacks", icon: Webhook, match: (p) => p.startsWith("/publisher/postbacks") },
  { href: "/publisher/statistics", label: "Reports", icon: BarChart3, match: isReports },
  { href: "/publisher/payments", label: "Wallet", icon: Wallet, match: isWallet },
  { href: "/publisher/rewards", label: "Rewards", icon: Trophy, match: (p) => p.startsWith("/publisher/rewards") },
]

const RAIL_FOOT: Item[] = [
  { href: "/docs", label: "Docs", icon: BookOpen, match: () => false },
  { href: "/publisher/support", label: "Support", icon: LifeBuoy, match: (p) => p.startsWith("/publisher/support") },
]

/** Phone tab bar: the five places people go most. The rest are under the avatar. */
const TABS: Item[] = [
  { href: "/publisher", label: "Overview", icon: LayoutDashboard, match: (p) => p === "/publisher" },
  { href: "/publisher/offers", label: "Offers", icon: Gift, match: (p) => p.startsWith("/publisher/offers") || p.startsWith("/publisher/smart-link") },
  { href: "/publisher/offerwall", label: "Offerwalls", short: "Walls", icon: LayoutGrid, match: (p) => p.startsWith("/publisher/offerwall") },
  { href: "/publisher/statistics", label: "Reports", icon: BarChart3, match: isReports },
  { href: "/publisher/payments", label: "Wallet", icon: Wallet, match: isWallet },
]

const ACCOUNT_LINKS = [
  { href: "/publisher/profile", label: "Profile", icon: UserRound },
  { href: "/publisher/smart-link", label: "Smart link", icon: Link2 },
  { href: "/publisher/postbacks", label: "Postbacks", icon: Webhook },
  { href: "/publisher/rewards", label: "Rewards", icon: Trophy },
  { href: "/publisher/rewards/invite", label: "Invite & earn", icon: Users },
  { href: "/publisher/support", label: "Support chat", icon: LifeBuoy },
  { href: "/docs", label: "Integration docs", icon: BookOpen },
]

type NavProps = { name: string; email: string; publisherId: string; balance: number }

/** Spinner shown in place of the icon while that page loads. */
function NavIcon({ icon: Icon, className }: { icon: typeof Wallet; className?: string }) {
  const { pending } = useLinkStatus()
  return pending ? (
    <span aria-hidden="true" className="size-5 animate-spin rounded-full border-[1.5px] border-white/20 border-t-white" />
  ) : (
    <Icon aria-hidden="true" className={className} />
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
    <span aria-hidden="true" className={cn("flex items-center justify-center rounded-[10px] bg-[#8B6CFF] font-semibold text-white", className)}>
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
        <p className="truncate text-[13px] text-[#A3A1B5]">{email}</p>
        <p className="mt-0.5 text-[12px] text-[#A3A1B5] tabular-nums">Publisher #{publisherId}</p>
      </div>
    </div>
  )
}

function Rail({ pathname }: { pathname: string }) {
  const link = (item: Item) => (
    <Link key={item.href} href={item.href} aria-current={item.match(pathname) ? "page" : undefined} className="ob-rail-link">
      <NavIcon icon={item.icon} className="size-5" />
      <span>{item.label}</span>
    </Link>
  )
  return (
    <aside className="ob-rail fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col items-center lg:flex">
      <Link href="/publisher" aria-label="OfferZoro, publisher overview" className="flex h-16 w-full shrink-0 items-center justify-center">
        <OfferZoroLogo className="h-[24px] w-[27px] text-[#9C84FF]" />
      </Link>
      <nav aria-label="Publisher" className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto py-2 [scrollbar-width:none]">
        {RAIL.map(link)}
        <div className="mt-auto flex flex-col items-center gap-1 border-t border-white/[0.08] pt-2">{RAIL_FOOT.map(link)}</div>
      </nav>
    </aside>
  )
}

export function PublisherNav({ name, email, publisherId, balance: initialBalance }: NavProps) {
  const pathname = usePathname()
  const router = useRouter()
  const balance = useLiveBalance(initialBalance)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => setSheetOpen(false), [pathname])

  return (
    <>
      <Rail pathname={pathname} />

      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#060609]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1480px] items-center gap-3 px-4 sm:px-6 lg:px-7">
          <Link href="/publisher" aria-label="Publisher overview" className="shrink-0 lg:hidden">
            <BrandLockup tone="light" />
          </Link>

          <div className="hidden min-w-0 flex-1 lg:block">
            <QuickSearch wide />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="lg:hidden">
              <QuickSearch compact />
            </div>
            <NotificationBell />
            <Link
              href="/publisher/payments"
              className="hidden h-10 items-center gap-1.5 rounded-[10px] px-3 text-[14px] text-[#A3A1B5] transition-colors hover:bg-white/[0.05] hover:text-white sm:flex"
              aria-label={`Wallet: ${formatMoney(balance)} balance`}
            >
              Balance <span className="font-semibold tabular-nums text-white">{formatMoney(balance)}</span>
            </Link>

            {/* Computer: menu */}
            <div className="hidden lg:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="rounded-[10px]" aria-label="Account menu">
                    <Avatar name={name} className="h-10 w-10 text-[15px]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[280px] p-2">
                  <div className="p-2">
                    <AccountCard name={name} email={email} publisherId={publisherId} />
                  </div>
                  <DropdownMenuSeparator className="bg-white/[0.08]" />
                  {ACCOUNT_LINKS.map((l) => (
                    <DropdownMenuItem key={l.href} asChild className="rounded-lg px-2.5 py-2 text-[14px] text-[#CFCDE0] focus:bg-white/[0.06] focus:text-white">
                      <Link href={l.href}>
                        <l.icon className="h-4 w-4 text-[#A3A1B5]" />
                        {l.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2 text-[14px] text-[#CFCDE0] focus:bg-white/[0.06] focus:text-white">
                    <a href={SUPPORT_HREF}>
                      <LifeBuoy className="h-4 w-4 text-[#A3A1B5]" />
                      Email support
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-white/[0.08]" />
                  <DropdownMenuItem
                    onSelect={() => signOut(router)}
                    className="rounded-lg px-2.5 py-2 text-[14px] text-[#FF8A80] focus:bg-[#FF8A80]/10 focus:text-[#FFA49C]"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Phone and tablet: bottom sheet */}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <button type="button" className="rounded-[10px] lg:hidden" aria-label="Account menu">
                  <Avatar name={name} className="h-10 w-10 text-[15px]" />
                </button>
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-[20px] border-white/10 bg-[#0C0C12] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
                <span aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
                <SheetTitle className="sr-only">Account</SheetTitle>
                <AccountCard name={name} email={email} publisherId={publisherId} />
                <Link
                  href="/publisher/payments"
                  className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 py-3 text-[14px] text-[#A3A1B5] sm:hidden"
                >
                  Balance <span className="text-[16px] font-semibold tabular-nums text-white">{formatMoney(balance)}</span>
                </Link>
                <div className="mt-3 grid gap-2 min-[360px]:grid-cols-2">
                  {ACCOUNT_LINKS.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="flex items-center gap-2.5 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-3 text-[14px] font-medium text-[#ECEBF5]"
                    >
                      <l.icon className="h-[18px] w-[18px] text-[#B9A9FF]" />
                      {l.label}
                    </Link>
                  ))}
                  <a
                    href={SUPPORT_HREF}
                    className="flex items-center gap-2.5 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-3 text-[14px] font-medium text-[#ECEBF5]"
                  >
                    <LifeBuoy className="h-[18px] w-[18px] text-[#B9A9FF]" />
                    Email support
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => signOut(router)}
                  className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#FF8A80]/25 bg-[#FF8A80]/[0.07] text-[14.5px] font-medium text-[#FF8A80]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Phone and tablet tab bar */}
      <nav aria-label="Publisher" className="ob-bar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid max-w-[640px] grid-cols-5">
          {TABS.map((tab) => (
            <Link key={tab.href} href={tab.href} aria-current={tab.match(pathname) ? "page" : undefined} className="ob-tab">
              <NavIcon icon={tab.icon} className="size-5" />
              {tab.short ?? tab.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  )
}

