import Link from "next/link"
import { ArrowRight, Eye, Globe, Heart, Rocket, Shield, Users, Zap } from "lucide-react"
import { LegalShell } from "@/components/home/legal-shell"
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

export const metadata = {
  title: "About OfferZoro — Rewarded Offerwall Platform",
  description:
    "OfferZoro is an affiliate tracking and offerwall platform, connecting advertisers and publishers through transparent, rewarded ad monetization.",
  alternates: { canonical: "/about" },
}

const VALUES = [
  { icon: Shield, title: "Trust", text: "Building lasting relationships through transparency and reliability." },
  { icon: Zap, title: "Innovation", text: "Continuously improving our technology to deliver better results." },
  { icon: Users, title: "Partnership", text: "Growing together with our advertisers and publishers." },
  { icon: Heart, title: "Integrity", text: "Doing what's right for our partners and their users." },
]

export default function AboutPage() {
  return (
    <LegalShell
      wide
      eyebrow="About us"
      title="Building a more rewarding way to advertise."
      subtitle="OfferZoro is a performance marketing company connecting advertisers with publishers through rewarded offerwalls."
    >
      <div className="grid gap-4 md:grid-cols-2">
        {[
          {
            icon: Eye,
            title: "Our vision",
            text: "To become the world's most trusted and innovative performance marketing platform, empowering businesses of all sizes to grow through transparent, rewarding and sustainable advertising.",
          },
          {
            icon: Rocket,
            title: "Our mission",
            text: "To create a fair and efficient marketplace where advertisers get measurable results and publishers earn meaningful rewards, with technology that maximizes value for everyone involved.",
          },
        ].map(({ icon: Icon, title, text }) => (
          <article key={title} className="rounded-2xl border border-oz-line bg-oz-surface p-7 sm:p-9">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-text">
              <Icon className="h-6 w-6" />
            </span>
            <h2 className="mt-6 text-[24px] font-semibold tracking-[-0.025em]">{title}</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-oz-muted">{text}</p>
          </article>
        ))}
      </div>

      <section className="mt-16 sm:mt-24">
        <h2 className="text-[32px] font-semibold tracking-[-0.03em] sm:text-[40px]">What we stand for</h2>
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-oz-line bg-oz-surface p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-oz-line bg-oz-surface text-oz-brand-text">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.015em]">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-oz-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="portal-glow relative mt-16 overflow-hidden rounded-[24px] px-6 py-12 text-center text-white sm:mt-24 sm:px-12 sm:py-16">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white">
          <Globe className="h-7 w-7" />
        </span>
        <h2 className="mx-auto mt-6 max-w-[640px] text-balance text-[30px] font-semibold tracking-[-0.03em] sm:text-[40px]">
          OfferZoro
        </h2>
        <p className="mx-auto mt-3 max-w-[620px] text-[16px] leading-relaxed text-white/70">
          Headquartered in India, we serve clients worldwide with offerwall solutions that drive growth for businesses and
          create earning opportunities for publishers.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3">
          <Link
            href="/sign-up"
            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-medium text-[#0F1222] transition hover:bg-white/90"
          >
            Become a publisher
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
          <Link href="/contact" className="inline-flex h-12 items-center rounded-xl px-6 text-[15px] font-medium text-white/75 ring-1 ring-inset ring-white/20 transition hover:bg-white/10 hover:text-white">
            Contact us
          </Link>
        </div>
      </section>
    </LegalShell>
  )
}
