import type { ReactNode } from "react"
import { SiteHeader } from "@/components/home/site-header"
import { SiteFooter } from "@/components/home/sections"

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
    <div className="min-h-screen bg-[#F2F1F8] font-sans text-[#0B0A1F] antialiased">
      <SiteHeader />
      <section className="portal-glow relative isolate overflow-hidden rounded-b-[36px] bg-[#0B0A1F] px-5 pb-14 pt-10 text-center text-white sm:rounded-b-[56px] sm:pb-20 sm:pt-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(60%_60%_at_50%_0%,black,transparent)]"
        />
        <span className="home-rise inline-flex items-center rounded-full bg-white/[0.07] px-4 py-1.5 text-[13px] font-semibold text-white/70 ring-1 ring-inset ring-white/10">
          {eyebrow}
        </span>
        <h1 className="home-rise mx-auto mt-5 max-w-[820px] text-balance text-[38px] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[60px]" style={{ animationDelay: "80ms" }}>
          {title}
        </h1>
        {subtitle && (
          <p className="home-rise mx-auto mt-4 max-w-[600px] text-pretty text-[16px] leading-relaxed text-white/60 sm:text-[18px]" style={{ animationDelay: "160ms" }}>
            {subtitle}
          </p>
        )}
      </section>
      <main className={wide ? "mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16" : "mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16"}>{children}</main>
      <SiteFooter />
    </div>
  )
}
