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
    <footer className="border-t border-[#E8EAF0] bg-white">
      <div className="mx-auto max-w-[1200px] px-5 pb-10 pt-16 sm:px-8 sm:pt-20">
        <div className="flex flex-col gap-8 border-b border-[#EEF0F4] pb-12 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-[560px] text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#0F1222] sm:text-[40px]">
            Rewards that work for everyone.
          </p>
          <div className="flex flex-wrap gap-2">
            {SOLUTIONS.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] px-4 py-2 text-[14px] font-medium text-[#0F1222] transition-colors hover:border-[#D3D7E1] hover:bg-[#F7F8FA]"
              >
                {s.label}
                <ArrowUpRight className="h-3.5 w-3.5 text-[#8A8FA3]" />
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pt-12 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.6fr]">
          <div className="col-span-2 md:col-span-1">
            <BrandLockup tone="dark" />
            <p className="mt-4 max-w-[240px] text-[14px] leading-relaxed text-[#5F6479]">The rewarded offerwall marketplace for apps and websites.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-block text-[14px] font-medium text-[#4C2EE6] hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-[13px] font-medium text-[#8A8FA3]">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="text-[14.5px] text-[#3D4152] transition-colors hover:text-[#0F1222]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 md:col-span-1">
            <p className="text-[13px] font-medium text-[#8A8FA3]">Stay in the loop</p>
            <div className="mt-4">
              <NewsletterForm />
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-[#EEF0F4] pt-6 text-[13px] text-[#8A8FA3] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} OfferZoro. All rights reserved.</p>
          <p>Rewarded advertising for apps and websites.</p>
        </div>
      </div>
    </footer>
  )
}
