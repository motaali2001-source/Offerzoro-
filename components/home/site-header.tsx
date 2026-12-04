"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowRight, Menu, X } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/#publishers", label: "Publishers" },
  { href: "/#advertisers", label: "Advertisers" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
  { href: "/docs", label: "Docs" },
]

/**
 * Floating pill navigation. It sits on the light sky hero, so pages that use
 * it start with a light background behind the top 84px (see header-offset.ts).
 */
export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <header className="sticky top-0 z-50 h-[76px] w-full px-3 pt-3 sm:h-[84px] sm:px-6">
      <div
        className={cn(
          "mx-auto flex h-[60px] max-w-[1180px] items-center gap-2 rounded-full pl-4 pr-2 ring-1 ring-inset transition-all duration-300 sm:h-[64px] sm:pl-6",
          scrolled || open
            ? "bg-white/90 shadow-[0_12px_40px_-18px_rgba(0,31,51,0.35)] ring-[#001F33]/[0.06] backdrop-blur-xl"
            : "bg-white/70 ring-white/80 backdrop-blur-md",
        )}
      >
        <Link href="/" aria-label="OfferZoro home" className="flex items-center">
          <BrandLockup tone="brand" />
        </Link>

        <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-2 text-[15px] font-medium text-[#001F33]/80 transition hover:bg-[#001F33]/[0.05] hover:text-[#001F33]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link
            href="/sign-in"
            className="hidden rounded-full bg-[#EEF1F2] px-5 py-2.5 text-[15px] font-medium text-[#001F33] transition hover:bg-[#E2E7EA] sm:inline-flex"
          >
            Log in
          </Link>
          <Link
            href="/sign-up"
            className="group hidden items-center gap-2 rounded-full bg-[#001F33] px-5 py-2.5 text-[15px] font-medium text-white transition hover:bg-[#0B3350] sm:inline-flex"
          >
            Get started
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="home-mobile-menu"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#001F33] text-white transition hover:bg-[#0B3350] lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="home-mobile-menu"
          className="mx-auto mt-2 max-h-[calc(100dvh-96px)] max-w-[1180px] overflow-y-auto rounded-[28px] bg-white p-3 shadow-[0_30px_80px_-30px_rgba(0,31,51,0.45)] ring-1 ring-[#001F33]/[0.06] lg:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-2xl px-4 py-4 text-[19px] font-semibold tracking-tight text-[#001F33] hover:bg-[#F2F8FB]"
              >
                {item.label}
                <ArrowRight className="h-5 w-5 text-[#001F33]/25" />
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid gap-2 border-t border-[#001F33]/[0.07] pt-4">
            <Link
              href="/sign-up"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-2 rounded-full bg-[#001F33] py-4 text-[16px] font-semibold text-white"
            >
              Create free account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/sign-in"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center rounded-full bg-[#EEF1F2] py-4 text-[16px] font-semibold text-[#001F33]"
            >
              Log in
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}

