"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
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

/** Site navigation: a solid sticky bar with dropdown menus. */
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
    const onScroll = () => setScrolled(window.scrollY > 4)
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
    <header className={cn("sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur", scrolled || open ? "border-[#E8EAF0]" : "border-transparent")}>
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center gap-6 px-5 sm:px-8">
        <Link href="/" aria-label="OfferZoro home" className="flex shrink-0 items-center">
          <BrandLockup tone="dark" />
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
                    "flex items-center gap-1 rounded-lg px-3 py-2 text-[14.5px] font-medium transition-colors",
                    isOpen ? "bg-[#F4F5F8] text-[#0F1222]" : "text-[#3D4152] hover:text-[#0F1222]",
                  )}
                >
                  {group.label}
                  <ChevronDown className={cn("h-4 w-4 text-[#8A8FA3] transition-transform", isOpen && "rotate-180")} />
                </button>
                <div
                  className={cn(
                    "absolute left-0 top-full z-50 pt-2 transition-[opacity,transform] duration-150",
                    isOpen ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
                  )}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setMenu(null)
                  }}
                >
                  <div className="w-[380px] rounded-2xl border border-[#E8EAF0] bg-white p-2 shadow-[0_24px_60px_-24px_rgba(15,18,34,0.28)]">
                    {group.items.map((item) => (
                      <Link
                        key={item.title}
                        href={item.href}
                        className="flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-[#F7F8FA]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E8EAF0] bg-white text-[#5B3DF5]">
                          <item.icon className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold text-[#0F1222]">{item.title}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-[#5F6479]">{item.text}</span>
                        </span>
                      </Link>
                    ))}
                    {group.footer && (
                      <Link
                        href={group.footer.href}
                        className="mt-1 flex items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[13.5px] font-medium text-[#4C2EE6] hover:bg-[#F2F0FF]"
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
            <Link key={link.href} href={link.href} className="rounded-lg px-3 py-2 text-[14.5px] font-medium text-[#3D4152] transition-colors hover:text-[#0F1222]">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/sign-in" className="hidden rounded-lg px-3 py-2 text-[14.5px] font-medium text-[#3D4152] transition-colors hover:text-[#0F1222] sm:block">
            Log in
          </Link>
          <Button asChild variant="outline" className="hidden md:inline-flex">
            <Link href="/contact">Get in touch</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/sign-up">Get started</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-mobile-menu"
            className="lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <div id="site-mobile-menu" className="h-[calc(100dvh-68px)] overflow-y-auto border-t border-[#E8EAF0] bg-white px-5 pb-10 pt-4 lg:hidden">
          {MENUS.map((group) => (
            <div key={group.label} className="border-b border-[#EEF0F4] py-3">
              <p className="px-1 text-[12.5px] font-medium text-[#8A8FA3]">{group.label}</p>
              <div className="mt-1">
                {group.items.map((item) => (
                  <Link key={item.title} href={item.href} className="flex items-center gap-3 rounded-lg px-1 py-2.5">
                    <item.icon className="h-[18px] w-[18px] text-[#5B3DF5]" />
                    <span className="text-[15.5px] font-medium text-[#0F1222]">{item.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="block border-b border-[#EEF0F4] px-1 py-4 text-[15.5px] font-medium text-[#0F1222]">
              {link.label}
            </Link>
          ))}
          <div className="mt-6 grid gap-2.5">
            <Button asChild size="lg">
              <Link href="/sign-up">Get started</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/contact">Get in touch</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href="/sign-in">Log in</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}
