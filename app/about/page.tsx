import Link from "next/link"
import { ArrowRight, Eye, Globe, Heart, Rocket, Shield, Users, Zap } from "lucide-react"
import { LegalShell } from "@/components/home/legal-shell"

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
      title={
        <>
          About{" "}
          <span className="bg-gradient-to-r from-[#0A9FDC] to-[#0279B0] bg-clip-text text-transparent">OfferZoro</span>
        </>
      }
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
          <article key={title} className="rounded-[28px] bg-white p-7 ring-1 ring-[#001F33]/[0.06] shadow-[0_24px_60px_-44px_rgba(0,31,51,0.35)] sm:p-9">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#001F33] text-[#AEE5FA]">
              <Icon className="h-6 w-6" />
            </span>
            <h2 className="mt-6 text-[26px] font-semibold tracking-[-0.03em]">{title}</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#546878]">{text}</p>
          </article>
        ))}
      </div>

      <section className="mt-16 sm:mt-24">
        <h2 className="text-center text-[32px] font-semibold tracking-[-0.04em] sm:text-[44px]">What we stand for</h2>
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-[26px] bg-white p-6 ring-1 ring-[#001F33]/[0.06]">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DDF3FC] text-[#03679A]">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-[19px] font-semibold tracking-[-0.02em]">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#546878]">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="portal-glow relative mt-16 overflow-hidden rounded-[36px] bg-[#001F33] px-6 py-12 text-center text-white sm:mt-24 sm:px-12 sm:py-16">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#AEE5FA]">
          <Globe className="h-7 w-7" />
        </span>
        <h2 className="mx-auto mt-6 max-w-[640px] text-balance text-[28px] font-semibold tracking-[-0.035em] sm:text-[40px]">
          OfferZoro
        </h2>
        <p className="mx-auto mt-3 max-w-[620px] text-[16px] leading-relaxed text-white/60">
          Headquartered in India, we serve clients worldwide with offerwall solutions that drive growth for businesses and
          create earning opportunities for publishers.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3">
          <Link
            href="/sign-up"
            className="group inline-flex items-center gap-2 rounded-full bg-[#0279B0] px-7 py-3.5 text-[16px] font-semibold text-white shadow-[0_14px_40px_-10px_rgba(2,121,176,0.95)] transition hover:bg-[#0A8BCB]"
          >
            Become a publisher
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
          <a href="mailto:support@offerzoro.com" className="inline-flex items-center rounded-full px-6 py-3.5 text-[16px] font-medium text-white/70 transition hover:text-white">
            Contact us
          </a>
        </div>
      </section>
    </LegalShell>
  )
}
