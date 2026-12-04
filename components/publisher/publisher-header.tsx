"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CreditCard,
  FileText,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  MessageCircle,
  User,
  Webhook,
  X,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { SignOutButton } from "@/components/publisher/sign-out-button"
import { cn } from "@/lib/utils"

const SUPPORT_CHAT_URL = "https://teams.live.com/l/invite/FEAJrsXL_mVnN_2Zg?v=g1"

type TabId =
  | "dashboard"
  | "offers"
  | "offerwall"
  | "conversions"
  | "payments"
  | "statistics"
  | "docs"
  | "profile"
  | "postbacks"

interface PublisherHeaderProps {
  /** Optional: the active tab is worked out from the URL when this is not given. */
  activeTab?: TabId
}

const TABS: { id: TabId; label: string; href: string; icon: typeof LayoutDashboard; isNew?: boolean }[] = [
  { id: "dashboard", label: "Dashboard", href: "/publisher", icon: LayoutDashboard },
  { id: "offers", label: "Offers", href: "/publisher/offers", icon: Gift },
  { id: "offerwall", label: "Offerwall", href: "/publisher/offerwall", icon: LayoutGrid, isNew: true },
  { id: "conversions", label: "Conversions", href: "/publisher/conversions", icon: Activity },
  { id: "statistics", label: "Statistics", href: "/publisher/statistics", icon: BarChart3 },
  { id: "payments", label: "Payments", href: "/publisher/payments", icon: CreditCard },
  { id: "profile", label: "Profile", href: "/publisher/profile", icon: User },
  { id: "postbacks", label: "Postbacks", href: "/publisher/postbacks", icon: Webhook },
  { id: "docs", label: "Docs", href: "/docs", icon: FileText },
]

function NewBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "rounded-full bg-gradient-to-r from-[#8B7CFF] to-[#5B4BF0] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white",
        className,
      )}
    >
      NEW
    </span>
  )
}

function tabFromPath(pathname: string): TabId | undefined {
  if (pathname === "/publisher") return "dashboard"
  if (pathname.startsWith("/docs")) return "docs"
  const hit = TABS.find((t) => t.href !== "/publisher" && (pathname === t.href || pathname.startsWith(t.href + "/")))
  return hit?.id
}

/** Small spinner shown on a nav item while its page is loading. */
function PendingSpinner() {
  const { pending } = useLinkStatus()
  return (
    <span
      aria-hidden="true"
      className={cn(
        "ml-auto h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white/25 border-t-white transition-opacity",
        pending ? "animate-spin opacity-100" : "opacity-0",
      )}
    />
  )
}

function NavList({ activeTab, onNavigate, large }: { activeTab?: TabId; onNavigate?: () => void; large?: boolean }) {
  return (
    <nav aria-label="Publisher" className="flex flex-col gap-1">
      {TABS.map((tab) => {
        const Icon = tab.icon
        const active = activeTab === tab.id
        return (
          <Link
            key={tab.id}
            href={tab.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-3xl px-3.5 font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98]",
              large ? "py-3.5 text-[17px]" : "py-2.5 text-[15px]",
              active
                ? "bg-[#6C5CFF] text-white shadow-[0_10px_30px_-12px_rgba(108,92,255,0.9)]"
                : "text-white/65 hover:bg-white/[0.06] hover:text-white",
            )}
          >
            <Icon className={cn("shrink-0", large ? "h-5 w-5" : "h-[18px] w-[18px]", active ? "text-white" : "text-white/45 group-hover:text-white/80")} />
            {tab.label}
            {tab.isNew && !active ? <NewBadge className="ml-auto" /> : <PendingSpinner />}
          </Link>
        )
      })}
    </nav>
  )
}

function SupportLink({ large, onNavigate }: { large?: boolean; onNavigate?: () => void }) {
  return (
    <a
      href={SUPPORT_CHAT_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 rounded-3xl bg-white/[0.05] px-3.5 font-medium text-white/80 ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.09] hover:text-white",
        large ? "py-3.5 text-[17px]" : "py-2.5 text-[15px]",
      )}
    >
      <MessageCircle className={cn("shrink-0 text-[#B9AEFF]", large ? "h-5 w-5" : "h-[18px] w-[18px]")} />
      Support
      <ArrowUpRight className="ml-auto h-4 w-4 text-white/35" />
    </a>
  )
}

/**
 * Publisher navigation: a fixed dark sidebar on large screens and a dark top
 * bar with a full-screen menu on phones and tablets.
 */
export function PublisherHeader({ activeTab: activeProp }: PublisherHeaderProps) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const activeTab = activeProp ?? tabFromPath(pathname)
  const current = TABS.find((t) => t.id === activeTab)

  // Close the phone menu whenever the page changes.
  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        data-portal-sidebar
        className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col overflow-hidden bg-[#0B0A1F] text-white lg:flex"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(80%_60%_at_20%_100%,rgba(108,92,255,0.35),transparent_70%)]" />
        <div className="relative flex h-[76px] shrink-0 items-center px-6">
          <Link href="/" aria-label="OfferZoro home">
            <BrandLockup />
          </Link>
          <span className="ml-2.5 rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] font-medium text-white/55 ring-1 ring-inset ring-white/10">
            Publisher
          </span>
        </div>
        <div className="relative flex-1 overflow-y-auto px-4 pb-4 pt-2">
          <NavList activeTab={activeTab} />
        </div>
        <div className="relative space-y-2 border-t border-white/[0.07] p-4">
          <SupportLink />
          <SignOutButton
            showLabel
            className="h-11 w-full justify-start rounded-3xl px-3.5 text-[15px] font-medium text-white/60 hover:bg-white/[0.06] hover:text-white"
          />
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
            aria-controls="publisher-mobile-menu"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          <Link href="/publisher" aria-label="Publisher dashboard">
            <BrandLockup />
          </Link>
          {current && !open && (
            <span className="ml-1 hidden truncate rounded-full bg-white/[0.07] px-2.5 py-1 text-[12px] font-medium text-white/60 min-[400px]:inline">
              {current.label}
            </span>
          )}
          <a
            href={SUPPORT_CHAT_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Support"
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-[#6C5CFF]/25 px-3.5 py-2 text-[14px] font-semibold text-[#C9C2FF] ring-1 ring-inset ring-[#8B7CFF]/40"
          >
            <MessageCircle className="h-4 w-4" />
            Support
          </a>
        </div>

        {open && (
          <div
            id="publisher-mobile-menu"
            className="h-[calc(100dvh-64px)] overflow-y-auto border-t border-white/10 bg-[#0B0A1F] px-3 pb-10 pt-3 sm:px-5"
          >
            <NavList activeTab={activeTab} onNavigate={() => setOpen(false)} large />
            <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-4">
              <SupportLink large onNavigate={() => setOpen(false)} />
              <SignOutButton
                showLabel
                className="h-12 w-full justify-start rounded-3xl px-3.5 text-[17px] font-medium text-white/60 hover:bg-white/[0.06] hover:text-white"
              />
            </div>
          </div>
        )}
      </header>
    </>
  )
}
