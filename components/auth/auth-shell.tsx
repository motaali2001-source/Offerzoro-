import Link from "next/link"
import type { ReactNode } from "react"
import { BadgeCheck, CreditCard, ShieldCheck, Users } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { PhoneMockup } from "@/components/home/phone-mockup"
import { TaskChip } from "@/components/home/task-chip"

const ADMIN_TILES = [
  { label: "Publisher approvals", icon: Users },
  { label: "Conversion review", icon: BadgeCheck },
  { label: "Payout requests", icon: CreditCard },
  { label: "Fraud & network health", icon: ShieldCheck },
]

/**
 * Shared frame for sign-in, sign-up and the verification steps: a light sky
 * brand panel (top on phones, left on desktop) and the form on a white card.
 */
export function AuthShell({ children, variant = "publisher" }: { children: ReactNode; variant?: "publisher" | "admin" }) {
  const admin = variant === "admin"
  return (
    <main className="min-h-svh bg-[#F4F9FC] font-sans text-[#001F33] lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="relative isolate overflow-hidden rounded-b-[32px] lg:sticky lg:top-0 lg:h-svh lg:rounded-b-none lg:rounded-r-[48px]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#B8F1FF_0%,#D2F4FF_55%,#ECF9FE_100%)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-80px] left-1/2 -z-10 h-[640px] w-[900px] -translate-x-1/2 bg-[radial-gradient(circle,rgba(10,159,220,0.4)_1.4px,transparent_1.8px)] bg-[size:15px_15px] [mask-image:radial-gradient(closest-side,black,transparent)]"
        />

        <div className="flex h-full flex-col px-6 pb-8 pt-6 sm:px-10 lg:px-14 lg:pb-0 lg:pt-10">
          <Link href="/" aria-label="OfferZoro home" className="w-fit">
            <BrandLockup tone="brand" />
          </Link>

          <div className="mt-7 max-w-[540px] lg:mt-14">
            <span className="hidden items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#0279B0] shadow-[0_6px_16px_-10px_rgba(0,31,51,0.4)] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {admin ? "Admin console" : "Free for publishers"}
            </span>
            <p className="text-balance text-[30px] font-bold leading-[1.04] tracking-[-0.035em] text-[#001F33] sm:mt-5 sm:text-[44px] lg:text-[52px]">
              {admin ? "Run OfferZoro from one place." : "Your users get rewarded. You get paid."}
            </p>
            <p className="mt-4 hidden max-w-[460px] text-[17px] leading-[1.6] text-[#001F33]/70 sm:block">
              {admin
                ? "Approve publishers, review conversions, pay out and keep every network healthy."
                : "Add the OfferZoro offerwall to your app or site, set your own currency and earn on every completed offer."}
            </p>
          </div>

          {admin ? (
            <div className="mt-auto hidden grid-cols-2 gap-3 pb-12 lg:grid">
              {ADMIN_TILES.map(({ label, icon: TileIcon }) => (
                <div key={label} className="rounded-[22px] bg-white/80 p-5 shadow-[0_18px_40px_-30px_rgba(0,31,51,0.6)] ring-1 ring-white backdrop-blur">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#001F33] text-white">
                    <TileIcon className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-[15px] font-semibold">{label}</p>
                  <p className="mt-1 text-[13px] text-[#001F33]/55">In your admin console</p>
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

      <section className="flex justify-center px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:items-center lg:py-16">
        <div className="w-full max-w-[440px] rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(0,31,51,0.35)] ring-1 ring-[#001F33]/[0.06] sm:p-9">
          {children}
        </div>
      </section>
    </main>
  )
}
