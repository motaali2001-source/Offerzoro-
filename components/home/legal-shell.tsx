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
    <div className="min-h-screen bg-[#F4F9FC] font-sans text-[#001F33] antialiased">
      <SiteHeader />
      <section className={cn("relative isolate overflow-hidden px-5 pb-14 text-center sm:pb-20", HEADER_OFFSET)}>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#B8F1FF_0%,#DDF6FE_70%,#F4F9FC_100%)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[1000px] -translate-x-1/2 bg-[radial-gradient(circle,rgba(10,159,220,0.35)_1.4px,transparent_1.8px)] bg-[size:15px_15px] [mask-image:radial-gradient(closest-side,black,transparent)]"
        />
        <div className="pt-10 sm:pt-16">
          <span className="home-rise inline-flex items-center rounded-full bg-white px-4 py-1.5 text-[13px] font-semibold text-[#0279B0] shadow-[0_6px_16px_-10px_rgba(0,31,51,0.4)]">
            {eyebrow}
          </span>
          <h1
            className="home-rise mx-auto mt-5 max-w-[820px] text-balance text-[38px] font-bold leading-[1.04] tracking-[-0.045em] sm:text-[60px]"
            style={{ animationDelay: "80ms" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="home-rise mx-auto mt-4 max-w-[600px] text-pretty text-[16px] leading-relaxed text-[#001F33]/70 sm:text-[18px]"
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
