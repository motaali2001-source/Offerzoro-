import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { NewsletterForm } from "@/components/marketing/contact-form"

export const SUPPORT_EMAIL = "support@offerzoro.com"

const SOLUTIONS = [
  { href: "/advertisers", label: "Advertise" },
  { href: "/publishers", label: "Monetize" },
  { href: "/docs", label: "Documentation" },
  { href: "/contact", label: "Contact" },
]

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "For publishers", href: "/publishers" },
      { label: "For advertisers", href: "/advertisers" },
      { label: "Documentation", href: "/docs" },
      { label: "Create account", href: "/sign-up" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Log in", href: "/sign-in" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.07] bg-[#05060A]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.16),transparent)]"
      />
      <div className="relative mx-auto max-w-[1200px] px-5 pb-10 pt-16 sm:px-8 sm:pt-20">
        <div className="flex flex-col gap-8 border-b border-white/[0.07] pb-12 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-[600px] text-balance font-display text-[30px] font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-[40px]">
            Rewards that work for <span className="mn-text-grad">everyone</span>.
          </p>
          <div className="flex flex-wrap gap-2">
            {SOLUTIONS.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[14px] font-medium text-white/85 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
              >
                {s.label}
                <ArrowUpRight className="h-3.5 w-3.5 text-white/40" />
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pt-12 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.6fr]">
          <div className="col-span-2 md:col-span-1">
            <BrandLockup tone="light" />
            <p className="mt-4 max-w-[240px] text-[14px] leading-relaxed text-white/50">The rewarded offerwall marketplace for apps and websites.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-block text-[14px] font-medium text-[#C2B6FF] hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/40">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="text-[14.5px] text-white/70 transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 md:col-span-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/40">Stay in the loop</p>
            <div className="mt-4">
              <NewsletterForm />
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-white/[0.07] pt-6 text-[13px] text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} OfferZoro. All rights reserved.</p>
          <p>Rewarded advertising for apps and websites.</p>
        </div>
      </div>
    </footer>
  )
}
