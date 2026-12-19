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
    <div className="site midnight min-h-screen bg-oz-canvas font-sans text-oz-ink antialiased">
      <SiteHeader />
      <section className="relative isolate overflow-hidden border-b border-white/[0.07] px-5 pb-14 sm:pb-20">
        <div
          aria-hidden="true"
          className="mn-aurora left-1/2 top-[-300px] -z-10 h-[560px] w-[900px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(217,194,154,0.42),transparent)]"
        />
        <div aria-hidden="true" className="grid-fade absolute inset-x-0 top-0 -z-10 h-[420px]" />
        <div aria-hidden="true" className="mn-grain -z-10" />
        <div className={wide ? "mx-auto max-w-6xl pt-10 sm:pt-16" : "mx-auto max-w-3xl pt-10 sm:pt-16"}>
          <Eyebrow className="home-rise">{eyebrow}</Eyebrow>
          <h1
            className="home-rise mt-5 max-w-[820px] text-balance text-[38px] font-semibold leading-[1.04] text-white sm:text-[56px]"
            style={{ animationDelay: "80ms" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="home-rise mt-5 max-w-[640px] text-pretty text-[16px] leading-relaxed text-white/60 sm:text-[18px]" style={{ animationDelay: "160ms" }}>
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
