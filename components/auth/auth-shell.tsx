import Link from "next/link"
import type { ReactNode } from "react"
import { BadgeCheck, CreditCard, ShieldCheck, Users } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { PhoneMockup } from "@/components/home/phone-mockup"
import { TaskChip } from "@/components/home/task-chip"
import { Coin } from "@/components/fun/coin"
import { IconTile, type Tone } from "@/components/fun/kit"

const ADMIN_TILES: { label: string; icon: typeof Users; tone: Tone }[] = [
  { label: "Publisher approvals", icon: Users, tone: "candy" },
  { label: "Conversion review", icon: BadgeCheck, tone: "mint" },
  { label: "Payout requests", icon: CreditCard, tone: "coin" },
  { label: "Fraud & network health", icon: ShieldCheck, tone: "sky" },
]

/**
 * Shared frame for sign-in, sign-up and the verification steps: a bright
 * gradient brand panel (top on phones, left on desktop) and the form on a
 * chunky white card.
 */
export function AuthShell({ children, variant = "publisher" }: { children: ReactNode; variant?: "publisher" | "admin" }) {
  const admin = variant === "admin"
  return (
    <main className="min-h-svh bg-[#F7F4FF] font-sans text-[#1C1442] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="relative isolate overflow-hidden rounded-b-[32px] text-white shadow-[0_6px_0_#3A20B5] lg:sticky lg:top-0 lg:h-svh lg:rounded-b-none lg:rounded-r-[48px] lg:shadow-[6px_0_0_#3A20B5]">
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[linear-gradient(160deg,#5B3DF5_0%,#8B3DF0_48%,#E0368A_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <span className="absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-[#23B5F2]/25 blur-[80px]" />
          <span className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#FFC024]/25 blur-[80px]" />
          <span className="absolute left-[12%] top-[22%] h-2.5 w-2.5 rotate-45 rounded-[3px] bg-[#FFE680]" />
          <span className="absolute right-[14%] top-[14%] h-2 w-2 rounded-full bg-white/80" />
          <span className="absolute right-[22%] top-[44%] hidden h-3 w-3 rotate-12 rounded-[4px] bg-[#7DF2C7]/80 lg:block" />
          <span className="absolute left-[8%] top-[62%] hidden h-2 w-2 rounded-full bg-[#FFB3D9] lg:block" />
        </div>
        <span aria-hidden="true" className="fun-float pointer-events-none absolute right-6 top-5 [--fun-rot:-12deg] sm:right-10 sm:top-8">
          <Coin className="h-10 w-10 sm:h-12 sm:w-12" />
        </span>

        <div className="flex h-full flex-col px-6 pb-8 pt-6 sm:px-10 lg:px-14 lg:pb-0 lg:pt-10">
          <Link href="/" aria-label="OfferZoro home" className="w-fit">
            <BrandLockup tone="light" />
          </Link>

          <div className="mt-7 max-w-[540px] lg:mt-14">
            <span className="hidden items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#7DF2C7]" />
              {admin ? "Admin console" : "Free for publishers"}
            </span>
            <p className="text-balance font-display text-[32px] font-semibold leading-[1.02] text-white drop-shadow-[0_3px_0_rgba(58,32,181,0.35)] sm:mt-5 sm:text-[46px] lg:text-[54px]">
              {admin ? (
                <>
                  Run OfferZoro from <span className="gold-text">one place.</span>
                </>
              ) : (
                <>
                  Your users get rewarded. <span className="gold-text">You get paid.</span>
                </>
              )}
            </p>
            <p className="mt-4 hidden max-w-[460px] text-[17px] font-semibold leading-[1.6] text-white/85 sm:block">
              {admin
                ? "Approve publishers, review conversions, pay out and keep every network healthy."
                : "Add the OfferZoro offerwall to your app or site, set your own currency and earn on every completed offer."}
            </p>
          </div>

          {admin ? (
            <div className="mt-auto hidden grid-cols-2 gap-3 pb-12 lg:grid">
              {ADMIN_TILES.map(({ label, icon, tone }) => (
                <div key={label} className="rounded-[24px] bg-white p-5 text-[#1C1442] shadow-[0_5px_0_rgba(58,32,181,0.35)]">
                  <IconTile icon={icon} tone={tone} />
                  <p className="mt-4 text-[15px] font-extrabold">{label}</p>
                  <p className="mt-1 text-[13px] font-semibold text-[#6B6589]">In your admin console</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="relative mt-auto hidden h-[min(48vh,460px)] overflow-hidden lg:block">
              <TaskChip n={1} label="Install & open" points={20} className="left-0 top-[70px] -rotate-[6deg] xl:left-[4%]" />
              <TaskChip n={4} label="Take a survey" points={250} delayed className="right-0 top-[230px] rotate-[5deg] xl:right-[4%]" />
              <div className="absolute left-1/2 top-6 -translate-x-1/2">
                <PhoneMockup offers={[]} />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="flex justify-center px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:items-center lg:py-16">
        <div className="w-full max-w-[440px] rounded-[30px] border-2 border-[#EEE9FD] bg-white p-6 shadow-[0_6px_0_#EEE9FD,0_30px_60px_-40px_rgba(28,20,66,0.35)] sm:p-9">
          {children}
        </div>
      </section>
    </main>
  )
}
