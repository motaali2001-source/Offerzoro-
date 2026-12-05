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
import { TONES, type Tone } from "@/components/fun/kit"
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
        "ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2",
        active ? "border-white/30 border-t-white" : "border-[#6A4CFF]/25 border-t-[#6A4CFF]",
      )}
    />
  ) : null
}

function NavList({ activeTab, onNavigate, large }: { activeTab?: TabId; onNavigate?: () => void; large?: boolean }) {
  return (
    <nav aria-label="Publisher" className="space-y-5">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#1C1442]/35">{group.title}</p>
          <div className="space-y-1">
            {group.tabs.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              const tone = TONES[tab.tone]
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl px-2 font-bold transition-[background-color,color,transform,box-shadow] duration-150 active:translate-y-[1px]",
                    large ? "py-2.5 text-[17px]" : "py-[7px] text-[15px]",
                    active
                      ? "bg-[linear-gradient(135deg,#7C5CFF,#6A4CFF)] text-white shadow-[0_4px_0_#4527D6]"
                      : "text-[#1C1442]/75 hover:bg-[#F5F2FF] hover:text-[#1C1442]",
                  )}
                >
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center rounded-xl transition",
                      large ? "h-9 w-9" : "h-8 w-8",
                      active ? "bg-white/20 text-white" : cn(tone.soft, tone.text, "group-hover:scale-105"),
                    )}
                  >
                    <Icon className={large ? "h-5 w-5" : "h-[17px] w-[17px]"} />
                  </span>
                  {tab.label}
                  {tab.isNew && !active ? (
                    <span className="ml-auto rounded-full bg-[#FF4D9D] px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow-[0_2px_0_#C21C6E]">NEW</span>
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
    <div className="relative overflow-hidden rounded-[22px] fun-gradient p-4 text-white shadow-[0_4px_0_#A12A86]">
      <span aria-hidden="true" className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-white/15" />
      <span aria-hidden="true" className="absolute -bottom-6 right-8 h-12 w-12 rounded-full bg-white/10" />
      <p className="font-display text-[17px] font-semibold">Need a hand?</p>
      <p className="mt-0.5 text-[13px] font-semibold text-white/80">Our team replies by email.</p>
      <a
        href={SUPPORT_HREF}
        onClick={onNavigate}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[13px] font-extrabold text-[#5537EE] shadow-[0_3px_0_rgba(28,20,66,0.25)] transition active:translate-y-[2px] active:shadow-none"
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
        className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r-2 border-[#EEE9FD] bg-white lg:flex"
      >
        <div className="flex h-[76px] shrink-0 items-center gap-2.5 px-5">
          <Link href="/" aria-label="OfferZoro home">
            <BrandLockup tone="dark" />
          </Link>
          <span className="rounded-full bg-[#EDE7FF] px-2 py-0.5 text-[11px] font-extrabold text-[#5537EE] shadow-[0_2px_0_#DCD2FD]">Publisher</span>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-1">
          <NavList activeTab={activeTab} />
        </div>
        <div className="space-y-2 border-t-2 border-[#EEE9FD] p-3">
          <HelpCard />
          <SignOutButton
            showLabel
            className="h-10 w-full justify-center rounded-xl border-2 border-[#EEE9FD] text-[13px] font-extrabold text-[#1C1442]/70 hover:bg-[#FFF1F4] hover:text-[#C0123C]"
          />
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
            aria-controls="publisher-mobile-menu"
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6A4CFF] text-white shadow-[0_3px_0_#4527D6] transition active:translate-y-[2px] active:shadow-[0_1px_0_#4527D6]"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          <Link href="/publisher" aria-label="Publisher dashboard">
            <BrandLockup tone="dark" />
          </Link>
          {current && !open && (
            <span className="ml-auto hidden truncate rounded-full bg-[#EFEAFE] px-3 py-1 text-[12px] font-extrabold text-[#5537EE] min-[420px]:inline">
              {current.label}
            </span>
          )}
        </div>

        {open && (
          <div id="publisher-mobile-menu" className="h-[calc(100dvh-64px)] overflow-y-auto bg-white px-3 pb-10 pt-4 sm:px-5">
            <NavList activeTab={activeTab} onNavigate={() => setOpen(false)} large />
            <div className="mt-5 space-y-3 border-t-2 border-[#EEE9FD] pt-4">
              <HelpCard onNavigate={() => setOpen(false)} />
              <SignOutButton
                showLabel
                className="h-12 w-full justify-center rounded-2xl border-2 border-[#EEE9FD] text-[16px] font-extrabold text-[#1C1442]/70"
              />
            </div>
          </div>
        )}
      </header>
    </>
  )
}
