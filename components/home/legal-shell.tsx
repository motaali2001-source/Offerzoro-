import type { ReactNode } from "react"
import { HEADER_OFFSET } from "@/components/home/header-offset"
import { SiteHeader } from "@/components/home/site-header"
import { SiteFooter } from "@/components/home/landing"
import { cn } from "@/lib/utils"

/** Shared frame for About, Privacy and Terms: the homepage header and footer around a readable card. */
export function LegalShell({
  eyebrow,
  title,
  subtitle,
  children,
  wide = false,
}: {
  eyebrow: string
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className="min-h-screen bg-[#F7F4FF] font-sans text-[#1C1442] antialiased">
      <SiteHeader />
      <section className={cn("relative isolate overflow-hidden px-5 pb-14 text-center sm:pb-20", HEADER_OFFSET)}>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#E3D8FF_0%,#EEE7FF_55%,#F7F4FF_100%)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[1000px] -translate-x-1/2 bg-[radial-gradient(circle,rgba(124,92,255,0.28)_1.4px,transparent_1.8px)] bg-[size:15px_15px] [mask-image:radial-gradient(closest-side,black,transparent)]"
        />
        <div className="pt-10 sm:pt-16">
          <span className="home-rise inline-flex items-center rounded-full border-2 border-[#EEE9FD] bg-white px-4 py-1.5 text-[13.5px] font-extrabold text-[#5537EE] shadow-[0_3px_0_#E4DCFF]">
            {eyebrow}
          </span>
          <h1
            className="home-rise mx-auto mt-5 max-w-[820px] text-balance font-display text-[40px] font-semibold leading-[1.04] sm:text-[62px]"
            style={{ animationDelay: "80ms" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="home-rise mx-auto mt-4 max-w-[600px] text-pretty text-[16px] leading-relaxed text-[#1C1442]/70 sm:text-[18px]"
              style={{ animationDelay: "160ms" }}
            >
              {subtitle}
            </p>
          )}
        </div>
      </section>
      <main className={wide ? "mx-auto max-w-6xl px-4 pb-16 sm:px-6" : "mx-auto max-w-3xl px-4 pb-16 sm:px-6"}>{children}</main>
      <SiteFooter />
    </div>
  )
}
