import type { ReactNode } from "react"
import { SiteHeader } from "@/components/home/site-header"
import { SiteFooter } from "@/components/marketing/site-footer"
import { Eyebrow } from "@/components/marketing/primitives"

/** Shared frame for About, Privacy and Terms: the site header and footer around readable content. */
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
    <div className="site min-h-screen bg-white font-sans text-[#0F1222] antialiased">
      <SiteHeader />
      <section className="relative isolate overflow-hidden border-b border-[#E8EAF0] px-5 pb-14 sm:pb-20">
        <div aria-hidden="true" className="grid-fade absolute inset-x-0 top-0 -z-10 h-[420px]" />
        <div className={wide ? "mx-auto max-w-6xl pt-12 sm:pt-20" : "mx-auto max-w-3xl pt-12 sm:pt-20"}>
          <Eyebrow className="home-rise">{eyebrow}</Eyebrow>
          <h1
            className="home-rise mt-4 max-w-[820px] text-balance text-[38px] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[56px]"
            style={{ animationDelay: "80ms" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="home-rise mt-4 max-w-[640px] text-pretty text-[16px] leading-relaxed text-[#5F6479] sm:text-[18px]" style={{ animationDelay: "160ms" }}>
              {subtitle}
            </p>
          )}
        </div>
      </section>
      <main className={wide ? "mx-auto max-w-6xl px-5 py-14 sm:py-16" : "mx-auto max-w-3xl px-5 py-14 sm:py-16"}>{children}</main>
      <SiteFooter />
    </div>
  )
}
