import Link from "next/link"
import type { ReactNode } from "react"
import { CheckCheck } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { PhoneMockup } from "@/components/home/phone-mockup"

/**
 * Shared frame for sign-in, sign-up and the verification steps: a dark violet
 * brand panel (top on phones, left on desktop) and the form on a white card.
 */
export function AuthShell({ children, variant = "publisher" }: { children: ReactNode; variant?: "publisher" | "admin" }) {
  const admin = variant === "admin"
  return (
    <main className="min-h-svh bg-[#F2F1F8] font-sans text-[#0B0A1F] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="relative isolate overflow-hidden rounded-b-[32px] bg-[#0B0A1F] text-white lg:sticky lg:top-0 lg:h-svh lg:rounded-b-none lg:rounded-r-[48px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_100%,rgba(108,92,255,0.55),transparent_70%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(60%_50%_at_40%_30%,black,transparent)]" />
        </div>

        <div className="flex h-full flex-col px-6 pb-8 pt-6 sm:px-10 lg:px-14 lg:pb-0 lg:pt-10">
          <Link href="/" aria-label="OfferZoro home" className="w-fit">
            <BrandLockup />
          </Link>

          <div className="mt-7 max-w-[520px] lg:mt-16">
            <span className="hidden items-center gap-2 rounded-full bg-white/[0.06] px-3.5 py-1.5 text-[13px] font-medium text-white/70 ring-1 ring-inset ring-white/10 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {admin ? "Admin console" : "Free for publishers"}
            </span>
            <p className="text-balance text-[30px] font-semibold leading-[1.04] tracking-[-0.045em] sm:mt-5 sm:text-[44px] lg:text-[54px]">
              {admin ? "Run OfferZoro " : "Your users get rewarded. "}
              <span className="bg-gradient-to-r from-[#C9C2FF] via-[#A99FFF] to-[#7C6CFF] bg-clip-text text-transparent">
                {admin ? "from one place." : "You get paid."}
              </span>
            </p>
            <p className="mt-4 hidden max-w-[440px] text-[17px] leading-[1.6] text-white/60 sm:block">
              {admin
                ? "Approve publishers, review conversions, pay out and keep every network healthy."
                : "Add the OfferZoro offerwall to your app or site, set your own currency and earn on every completed offer."}
            </p>
          </div>

          {admin && (
            <div className="mt-auto hidden grid-cols-2 gap-3 pb-12 lg:grid">
              {["Publisher approvals", "Conversion review", "Payout requests", "Network health"].map((label) => (
                <div key={label} className="rounded-[22px] bg-white/[0.06] p-5 ring-1 ring-inset ring-white/10">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6C5CFF]/30 text-[#C9C2FF]">
                    <CheckCheck className="h-4 w-4" />
                  </span>
                  <p className="mt-4 text-[15px] font-semibold">{label}</p>
                  <p className="mt-1 text-[13px] text-white/50">In your command center</p>
                </div>
              ))}
            </div>
          )}
          <div className={`relative mt-auto h-[min(46vh,440px)] overflow-hidden ${admin ? "hidden" : "hidden lg:block"}`}>
            <div className="absolute left-1/2 top-6 -translate-x-1/2">
              <div className="relative">
                <PhoneMockup offers={[]} />
                <div className="pointer-events-none absolute -right-28 top-24 z-20">
                  <div className="home-float flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 text-[#0B0A1F] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.75)]">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#8B7CFF] to-[#5B4BF0] text-white">
                      <CheckCheck className="h-5 w-5" />
                    </span>
                    <span className="whitespace-nowrap leading-tight">
                      <span className="block text-[15px] font-semibold">Conversion approved</span>
                      <span className="block text-[12px] text-[#6B6A80]">Reward sent to user</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="flex justify-center px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:items-center lg:py-16">
        <div className="w-full max-w-[440px] rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(11,10,31,0.35)] ring-1 ring-[#0B0A1F]/[0.06] sm:p-9">
          {children}
        </div>
      </section>
    </main>
  )
}
