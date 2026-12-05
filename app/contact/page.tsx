import type { Metadata } from "next"
import Link from "next/link"
import { BookOpen, LayoutGrid, Mail, Megaphone } from "lucide-react"
import { SiteHeader } from "@/components/home/site-header"
import { SiteFooter, SUPPORT_EMAIL } from "@/components/marketing/site-footer"
import { ContactForm } from "@/components/marketing/contact-form"
import { Container, Eyebrow } from "@/components/marketing/primitives"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

export const metadata: Metadata = {
  title: "Contact us",
  description: "Talk to the OfferZoro team about advertising, monetizing your app or website, partnerships or support.",
}

const TOPICS = ["advertising", "publishing", "partnership", "support", "other"] as const
type Topic = (typeof TOPICS)[number]

const ROUTES = [
  { icon: Megaphone, title: "Advertisers", text: "Launch a campaign and pay for completed actions.", href: "/advertisers", link: "How advertising works" },
  { icon: LayoutGrid, title: "Publishers", text: "Add the offerwall to your app or website.", href: "/publishers", link: "How the offerwall works" },
  { icon: BookOpen, title: "Developers", text: "Integration guides for iframes, WebViews and postbacks.", href: "/docs", link: "Read the docs" },
]

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams
  const defaultTopic: Topic = TOPICS.includes(topic as Topic) ? (topic as Topic) : "advertising"

  return (
    <div className="site midnight min-h-screen bg-oz-canvas font-sans text-oz-ink antialiased">
      <SiteHeader />
      <main>
        <section className="relative isolate overflow-hidden">
          <div aria-hidden="true" className="grid-fade absolute inset-x-0 top-0 -z-10 h-[480px]" />
          <Container className="grid gap-12 pb-24 pt-14 sm:pt-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <Eyebrow icon={Mail}>Contact</Eyebrow>
              <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.05] tracking-[-0.04em] text-oz-ink sm:text-[52px]">
                Talk to the OfferZoro team
              </h1>
              <p className="mt-5 max-w-[480px] text-[17px] leading-[1.65] text-oz-muted">
                Whether you want to run a campaign, monetize your app or partner with us, send us a message and we&apos;ll reply by email.
              </p>
              <div className="mt-10 space-y-3">
                {ROUTES.map((r) => (
                  <Link
                    key={r.title}
                    href={r.href}
                    className="group flex items-start gap-4 rounded-2xl border border-oz-line p-4 transition-colors hover:border-oz-field-2 hover:bg-oz-soft"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-text">
                      <r.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15.5px] font-semibold text-oz-ink">{r.title}</span>
                      <span className="mt-0.5 block text-[14px] text-oz-muted">{r.text}</span>
                      <span className="mt-1.5 block text-[13.5px] font-medium text-oz-brand-ink group-hover:underline">{r.link}</span>
                    </span>
                  </Link>
                ))}
              </div>
              <p className="mt-8 text-[14.5px] text-oz-muted">
                Prefer email? Write to{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-oz-brand-ink hover:underline">
                  {SUPPORT_EMAIL}
                </a>
                .
              </p>
            </div>
            <ContactForm defaultTopic={defaultTopic} className="shadow-[0_30px_80px_-40px_rgba(15,18,34,0.3)]" />
          </Container>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
