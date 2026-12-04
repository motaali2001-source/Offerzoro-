"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowRight, LogIn, Menu, X } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "#publishers", label: "Publishers" },
  { href: "#advertisers", label: "Advertisers" },
  { href: "#integration", label: "Integration" },
  { href: "#faq", label: "FAQ" },
  { href: "/docs", label: "Docs" },
]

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
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b transition-colors duration-300",
        scrolled || open
          ? "border-white/10 bg-[#0B0A1F]/85 backdrop-blur-xl"
          : "border-transparent bg-[#0B0A1F]",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:h-[72px] sm:px-6">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="home-mobile-menu"
          className="-ml-1.5 flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white lg:hidden"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>

        <Link href="/" aria-label="OfferZoro home" className="flex items-center">
          <BrandLockup />
        </Link>

        <nav aria-label="Main" className="ml-10 hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-[14px] font-medium text-white/65 transition hover:bg-white/[0.06] hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/sign-in"
            className="hidden rounded-full px-4 py-2 text-[14px] font-medium text-white/75 transition hover:text-white lg:inline-flex"
          >
            Log in
          </Link>
          <Link
            href="/sign-up"
            className="hidden items-center gap-1.5 rounded-full bg-[#6C5CFF] px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(108,92,255,0.9)] transition hover:bg-[#7B6CFF] lg:inline-flex"
          >
            Get started
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 rounded-full bg-[#6C5CFF]/25 px-4 py-2 text-[15px] font-semibold text-[#C9C2FF] ring-1 ring-inset ring-[#8B7CFF]/40 transition hover:bg-[#6C5CFF]/35 lg:hidden"
          >
            <LogIn className="h-4 w-4" />
            Log in
          </Link>
        </div>
      </div>

      {open && (
        <div
          id="home-mobile-menu"
          className="h-[calc(100dvh-64px)] overflow-y-auto border-t border-white/10 bg-[#0B0A1F] px-4 pb-10 pt-4 lg:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-white/[0.07] py-4 text-[22px] font-medium tracking-tight text-white"
              >
                {item.label}
                <ArrowRight className="h-5 w-5 text-white/30" />
              </Link>
            ))}
          </nav>
          <div className="mt-8 grid gap-3">
            <Link
              href="/sign-up"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-2 rounded-full bg-[#6C5CFF] py-4 text-[16px] font-semibold text-white"
            >
              Create free account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/sign-in"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center rounded-full bg-white/[0.07] py-4 text-[16px] font-semibold text-white ring-1 ring-inset ring-white/10"
            >
              Log in
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
