"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowRight, Menu, X } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/#publishers", label: "Publishers" },
  { href: "/#advertisers", label: "Advertisers" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
  { href: "/docs", label: "Docs" },
]

/**
 * Floating navigation bar. It floats over each page's hero, so pages that use
 * it draw their hero background behind the top 84px (see header-offset.ts).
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
          "mx-auto flex h-[60px] max-w-[1180px] items-center gap-2 rounded-[22px] border-2 pl-4 pr-2 transition-all duration-300 sm:h-[64px] sm:pl-5",
          scrolled || open
            ? "border-[#EEE9FD] bg-white/95 shadow-[0_4px_0_#EEE9FD,0_18px_40px_-22px_rgba(28,20,66,0.35)] backdrop-blur-xl"
            : "border-white/70 bg-white/90 shadow-[0_4px_0_rgba(58,32,181,0.22)] backdrop-blur-md",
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
              className="rounded-xl px-3.5 py-2 text-[15px] font-bold text-[#1C1442]/75 transition hover:bg-[#F3EFFF] hover:text-[#5537EE]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Button asChild variant="secondary" className="hidden sm:inline-flex">
            <Link href="/sign-in">Log in</Link>
          </Button>
          <Button asChild variant="coin" className="group hidden sm:inline-flex">
            <Link href="/sign-up">
              Start earning
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="home-mobile-menu"
            className="lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <div
          id="home-mobile-menu"
          className="mx-auto mt-2 max-h-[calc(100dvh-96px)] max-w-[1180px] overflow-y-auto rounded-[28px] border-2 border-[#EEE9FD] bg-white p-3 shadow-[0_5px_0_#EEE9FD,0_30px_80px_-30px_rgba(28,20,66,0.45)] lg:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-[20px] font-semibold text-[#1C1442] hover:bg-[#F3EFFF]"
              >
                {item.label}
                <ArrowRight className="h-5 w-5 text-[#6A4CFF]/40" />
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid gap-2.5 border-t-2 border-dashed border-[#EEE9FD] pt-4">
            <Button asChild variant="coin" size="lg" className="w-full">
              <Link href="/sign-up" onClick={() => setOpen(false)}>
                Create free account
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg" className="w-full">
              <Link href="/sign-in" onClick={() => setOpen(false)}>
                Log in
              </Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}
