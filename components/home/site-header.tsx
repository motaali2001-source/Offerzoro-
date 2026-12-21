"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Gift,
  ArrowRight,
  BookOpen,
  ChevronDown,
  CircleHelp,
  LayoutGrid,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Route,
  UserPlus,
  X,
} from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { isFestive } from "@/lib/season"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type MenuItem = { href: string; title: string; text: string; icon: typeof Megaphone }
type MenuGroup = { label: string; items: MenuItem[]; footer?: { href: string; label: string } }

const MENUS: MenuGroup[] = [
  {
    label: "Advertise",
    items: [
      { href: "/advertisers", title: "Advertise on OfferZoro", text: "Reach users who complete installs, sign-ups and levels.", icon: Megaphone },
      { href: "/advertisers#how-it-works", title: "How campaigns work", text: "From your brief to paid results in four steps.", icon: Route },
      { href: "/contact?topic=advertising", title: "Talk to our team", text: "Tell us your goals and target markets.", icon: MessageSquare },
    ],
    footer: { href: "/advertisers", label: "Explore advertising" },
  },
  {
    label: "Monetize",
    items: [
      { href: "/publishers", title: "Rewarded offerwall", text: "Earn on every offer your users complete.", icon: LayoutGrid },
      { href: "/docs", title: "Integration docs", text: "Iframe, WebView and postback guides.", icon: BookOpen },
      { href: "/sign-up", title: "Create a publisher account", text: "Free to join. Set up your wall in minutes.", icon: UserPlus },
    ],
    footer: { href: "/publishers", label: "Explore the offerwall" },
  },
  {
    label: "Resources",
    items: [
      { href: "/docs", title: "Documentation", text: "Everything you need to integrate.", icon: BookOpen },
      { href: "/#faq", title: "FAQ", text: "Payouts, approvals and integration questions.", icon: CircleHelp },
      { href: "/contact", title: "Contact", text: "Write to our team.", icon: Mail },
    ],
  },
]

const LINKS = [{ href: "/about", label: "About" }]

/** Site navigation: see-through over the hero, frosted glass once the page scrolls. */
export function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setOpen(false)
    setMenu(null)
  }, [pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(null)
        setOpen(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const enter = (label: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setMenu(label)
  }
  const leave = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setMenu(null), 120)
  }

  return (
    <>
    {isFestive() && <ChristmasRibbon />}
    <header
      className={cn(
        "oz-site-nav sticky top-0 z-50 w-full border-b transition-[background-color,border-color] duration-200",
        scrolled || open
          ? "border-white/[0.07] bg-[#05060A]/80 backdrop-blur-xl supports-[backdrop-filter]:bg-[#05060A]/65"
          : "border-white/[0.08] bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-2 px-4 sm:h-[72px] lg:gap-8 sm:px-8">
        <Link href="/" aria-label="OfferZoro home" className="flex shrink-0 items-center">
          <BrandLockup tone="light" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {MENUS.map((group) => {
            const isOpen = menu === group.label
            return (
              <div key={group.label} className="relative" onMouseEnter={() => enter(group.label)} onMouseLeave={leave}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setMenu(isOpen ? null : group.label)}
                  onFocus={() => enter(group.label)}
                  className={cn(
                    "flex items-center gap-1 rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors",
                    isOpen ? "bg-white/[0.07] text-white" : "text-white/65 hover:text-white",
                  )}
                >
                  {group.label}
                  <ChevronDown className={cn("h-4 w-4 text-white/40 transition-transform", isOpen && "rotate-180")} />
                </button>
                <div
                  className={cn(
                    "absolute left-0 top-full z-50 pt-2.5 transition-[opacity,transform] duration-150",
                    isOpen ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
                  )}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setMenu(null)
                  }}
                >
                  <div className="w-[384px] rounded-2xl border border-white/10 bg-[#0D0E16]/95 p-2 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl">
                    {group.items.map((item) => (
                      <Link
                        key={item.title}
                        href={item.href}
                        className="flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-white/[0.05]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7C5CFF]/15 text-[#B2A4FF] ring-1 ring-inset ring-[#7C5CFF]/25">
                          <item.icon className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold text-white">{item.title}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-white/55">{item.text}</span>
                        </span>
                      </Link>
                    ))}
                    {group.footer && (
                      <Link
                        href={group.footer.href}
                        className="mt-1 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 text-[13.5px] font-medium text-[#C2B6FF] transition-colors hover:bg-white/[0.07]"
                      >
                        {group.footer.label}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="rounded-full px-3.5 py-2 text-[14.5px] font-medium text-white/65 transition-colors hover:text-white">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/sign-in" className="hidden rounded-full px-3.5 py-2 text-[14.5px] font-medium text-white/70 transition-colors hover:text-white sm:block">
            Log in
          </Link>
          <Button asChild variant="frost" className="hidden h-10 rounded-full px-5 xl:inline-flex">
            <Link href="/contact">Get in touch</Link>
          </Button>
          <Button asChild variant="bright" className="h-10 rounded-full px-3 text-[13px] font-semibold sm:px-5 sm:text-sm">
            <Link href="/sign-up">Get started</Link>
          </Button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-mobile-menu"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white transition-colors hover:bg-white/10 lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="site-mobile-menu" className="h-[calc(100dvh-64px)] overflow-y-auto border-t border-white/[0.07] bg-[#05060A] px-5 pb-10 pt-3 sm:h-[calc(100dvh-72px)] lg:hidden">
          {MENUS.map((group) => (
            <div key={group.label} className="border-b border-white/[0.07] py-3">
              <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-white/40">{group.label}</p>
              <div className="mt-1.5">
                {group.items.map((item) => (
                  <Link key={item.title} href={item.href} className="flex items-center gap-3 rounded-xl px-1 py-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C5CFF]/15 text-[#B2A4FF]">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="text-[15.5px] font-medium text-white">{item.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="block border-b border-white/[0.07] px-1 py-4 text-[15.5px] font-medium text-white">
              {link.label}
            </Link>
          ))}
          <div className="mt-6 grid gap-2.5">
            <Button asChild size="lg" variant="bright" className="h-[52px] rounded-full text-[15.5px] font-semibold">
              <Link href="/sign-up">Get started</Link>
            </Button>
            <Button asChild size="lg" variant="frost" className="h-[52px] rounded-full text-[15.5px]">
              <Link href="/contact">Get in touch</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="h-[52px] rounded-full text-[15.5px] text-white/75 hover:bg-white/[0.06] hover:text-white">
              <Link href="/sign-in">Log in</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
    </>
  )
}

/** Christmas season note above the header: points publishers to the Christmas boost (ends by itself on 6 January). */
function ChristmasRibbon() {
  return (
    <div className="relative z-[51] border-b border-white/[0.08] bg-[linear-gradient(90deg,#1A1440,#2D2170_50%,#1A1440)] text-white/85">
      <p className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-5 py-2 text-center text-[13px] leading-snug sm:px-8">
        <span>
          <Gift aria-hidden="true" className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px text-[#A090FF]" />
          <span className="season-full">Christmas boost · Give users up to 2× coins until 6 January.</span>
          <span className="season-short hidden">Up to 2× coins until 6 Jan</span>
        </span>
        <Link href="/publisher#christmas-boost" className="font-semibold text-white underline decoration-[#A090FF]/70 underline-offset-[3px] hover:decoration-white">
          Switch it on
        </Link>
      </p>
    </div>
  )
}
