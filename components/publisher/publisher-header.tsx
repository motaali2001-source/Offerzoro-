"use client"

import { useEffect, useState } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import {
  Activity,
  BarChart3,
  CreditCard,
  FileText,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  Menu,
  User,
  Webhook,
  X,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { SignOutButton } from "@/components/publisher/sign-out-button"
import type { Tone } from "@/components/fun/kit"
import { cn } from "@/lib/utils"

export const SUPPORT_HREF = `mailto:support@offerzoro.com?subject=${encodeURIComponent("OfferZoro publisher support")}`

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

type Tab = { id: TabId; label: string; href: string; icon: typeof LayoutDashboard; tone: Tone; isNew?: boolean }

const GROUPS: { title: string; tabs: Tab[] }[] = [
  {
    title: "Earn",
    tabs: [
      { id: "dashboard", label: "Dashboard", href: "/publisher", icon: LayoutDashboard, tone: "violet" },
      { id: "offerwall", label: "Offerwall", href: "/publisher/offerwall", icon: LayoutGrid, tone: "candy", isNew: true },
      { id: "offers", label: "Offers", href: "/publisher/offers", icon: Gift, tone: "sun" },
    ],
  },
  {
    title: "Track",
    tabs: [
      { id: "conversions", label: "Conversions", href: "/publisher/conversions", icon: Activity, tone: "mint" },
      { id: "statistics", label: "Statistics", href: "/publisher/statistics", icon: BarChart3, tone: "sky" },
    ],
  },
  {
    title: "Account",
    tabs: [
      { id: "payments", label: "Payments", href: "/publisher/payments", icon: CreditCard, tone: "coin" },
      { id: "postbacks", label: "Postbacks", href: "/publisher/postbacks", icon: Webhook, tone: "violet" },
      { id: "profile", label: "Profile", href: "/publisher/profile", icon: User, tone: "candy" },
      { id: "docs", label: "Docs", href: "/docs", icon: FileText, tone: "sky" },
    ],
  },
]
const TABS = GROUPS.flatMap((g) => g.tabs)

function tabFromPath(pathname: string): TabId | undefined {
  if (pathname === "/publisher") return "dashboard"
  if (pathname.startsWith("/docs")) return "docs"
  const hit = TABS.find((t) => t.href !== "/publisher" && (pathname === t.href || pathname.startsWith(t.href + "/")))
  return hit?.id
}

/** Small spinner shown on a nav item while its page is loading. */
function PendingSpinner({ active }: { active: boolean }) {
  const { pending } = useLinkStatus()
  return pending ? (
    <span
      aria-hidden="true"
      className={cn(
        "ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border",
        "border-[#5B3DF5]/25 border-t-[#5B3DF5]",
      )}
    />
  ) : null
}

function NavList({ activeTab, onNavigate, large }: { activeTab?: TabId; onNavigate?: () => void; large?: boolean }) {
  return (
    <nav aria-label="Publisher" className="space-y-5">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-2.5 pb-1.5 text-[12px] font-medium text-[#8A8FA3]">{group.title}</p>
          <div className="space-y-0.5">
            {group.tabs.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-2.5 rounded-lg px-2.5 font-medium transition-colors duration-150",
                    large ? "py-2.5 text-[15.5px]" : "py-[7px] text-[14px]",
                    active ? "bg-[#F2F0FF] text-[#4C2EE6]" : "text-[#3D4152] hover:bg-[#F4F5F8] hover:text-[#0F1222]",
                  )}
                >
                  <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-[#5B3DF5]" : "text-[#8A8FA3] group-hover:text-[#5F6479]")} />
                  {tab.label}
                  {tab.isNew && !active ? (
                    <span className="ml-auto rounded-md bg-[#F2F0FF] px-1.5 py-0.5 text-[11px] font-medium text-[#4C2EE6]">New</span>
                  ) : (
                    <PendingSpinner active={active} />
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

/** A friendly help card at the bottom of the menu. */
function HelpCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="rounded-xl border border-[#E8EAF0] bg-[#F7F8FA] p-3.5">
      <p className="text-[13.5px] font-semibold text-[#0F1222]">Need help?</p>
      <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#5F6479]">Our publisher team answers by email.</p>
      <a
        href={SUPPORT_HREF}
        className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4C2EE6] hover:underline"
      >
        <Mail className="h-4 w-4" />
        Email support
      </a>
    </div>
  )
}

/**
 * Publisher navigation: a fixed light sidebar on large screens and a light top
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
        className="fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-[#E8EAF0] bg-white lg:flex"
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
          <Link href="/" aria-label="OfferZoro home">
            <BrandLockup tone="dark" />
          </Link>
          <span className="rounded-md border border-[#E8EAF0] bg-[#F7F8FA] px-1.5 py-0.5 text-[11px] font-medium text-[#5F6479]">Publisher</span>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-1">
          <NavList activeTab={activeTab} />
        </div>
        <div className="space-y-2 border-t border-[#E8EAF0] p-3">
          <HelpCard />
          <SignOutButton
            showLabel
            className="h-9 w-full justify-center rounded-lg border border-[#E8EAF0] text-[13px] font-medium text-[#3D4152] hover:bg-[#FDF2F2] hover:text-[#C2272D]"
          />
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-[60] border-b border-[#E8EAF0] bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-16 items-center gap-2.5 px-3 sm:px-5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="publisher-mobile-menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E8EAF0] bg-white text-[#0F1222] transition hover:bg-[#F7F8FA]"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          <Link href="/publisher" aria-label="Publisher dashboard">
            <BrandLockup tone="dark" />
          </Link>
          {current && !open && (
            <span className="ml-auto hidden truncate rounded-md bg-[#F2F3F7] px-2 py-1 text-[12px] font-medium text-[#3D4152] min-[420px]:inline">
              {current.label}
            </span>
          )}
        </div>

        {open && (
          <div id="publisher-mobile-menu" className="h-[calc(100dvh-64px)] overflow-y-auto bg-white px-3 pb-10 pt-4 sm:px-5">
            <NavList activeTab={activeTab} onNavigate={() => setOpen(false)} large />
            <div className="mt-5 space-y-3 border-t border-[#E8EAF0] pt-4">
              <HelpCard onNavigate={() => setOpen(false)} />
              <SignOutButton
                showLabel
                className="h-11 w-full justify-center rounded-lg border border-[#E8EAF0] text-[15px] font-medium text-[#3D4152]"
              />
            </div>
          </div>
        )}
      </header>
    </>
  )
}
