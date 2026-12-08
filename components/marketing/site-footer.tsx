import Link from "next/link"
import { BrandLockup } from "@/components/home/brand"
import { NewsletterForm } from "@/components/marketing/contact-form"

export const SUPPORT_EMAIL = "support@offerzoro.com"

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
    <footer className="border-t border-white/[0.07] bg-[#0E1014]">
      <div className="mx-auto max-w-[1200px] px-5 pb-10 pt-4 sm:px-8 sm:pt-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 pt-12 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.6fr]">
          <div className="col-span-2 md:col-span-1">
            <BrandLockup tone="light" />
            <p className="mt-4 max-w-[240px] text-[14px] leading-relaxed text-white/50">The rewarded offerwall marketplace for apps and websites.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-block text-[14px] font-medium text-[#B5ABFF] hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-[13.5px] font-medium text-white/45">{col.title}</p>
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
            <p className="text-[13.5px] font-medium text-white/45">Stay in the loop</p>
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
