import Link from "next/link"
import type { ReactNode } from "react"
import { BadgeCheck, CreditCard, Network, ShieldCheck, Users } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { CheckList, Eyebrow } from "@/components/marketing/primitives"
import { ChartCard, EarningsCard, PhoneOfferwall, RewardToast } from "@/components/marketing/mockups"

const ADMIN_FEATURES = [
  { label: "Publisher approvals", icon: Users },
  { label: "Conversion review", icon: BadgeCheck },
  { label: "Payout requests", icon: CreditCard },
  { label: "Fraud checks", icon: ShieldCheck },
  { label: "Network sync", icon: Network },
]

/**
 * Shared frame for sign-in, sign-up and the verification steps: the form on
 * the left and a product preview on the right (desktop only).
 */
export function AuthShell({ children, variant = "publisher" }: { children: ReactNode; variant?: "publisher" | "admin" }) {
  const admin = variant === "admin"
  return (
    <main className="oz-auth site midnight relative isolate min-h-svh overflow-hidden bg-oz-canvas font-sans text-oz-ink lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div
        aria-hidden="true"
        className="mn-aurora left-[-260px] top-[-300px] -z-10 h-[640px] w-[760px] bg-[radial-gradient(closest-side,rgba(124,92,255,0.34),transparent)]"
      />
      <div
        aria-hidden="true"
        className="mn-aurora bottom-[-320px] left-[10%] -z-10 h-[560px] w-[620px] bg-[radial-gradient(closest-side,rgba(47,107,255,0.14),transparent)]"
      />
      <section className="flex min-h-svh flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="OfferZoro home" className="w-fit">
            <BrandLockup tone="light" />
          </Link>
          <Link href="/" className="text-[13.5px] font-medium text-oz-muted hover:text-oz-ink">
            Back to website
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-oz-faint">
          <span>© {new Date().getFullYear()} OfferZoro</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:text-oz-ink">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-oz-ink">
              Terms
            </Link>
            <Link href="/contact" className="hover:text-oz-ink">
              Contact
            </Link>
          </span>
        </div>
      </section>

      <section className="hidden p-3 lg:block">
        <div className="oz-auth-art mn-edge relative flex h-full min-h-[680px] flex-col overflow-hidden rounded-[28px] bg-[#0B0C14] px-12 pt-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-40 -top-48 h-[620px] w-[720px] rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.42),transparent)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-56 -left-40 h-[560px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgba(95,212,255,0.14),transparent)]"
          />
          <div aria-hidden="true" className="mn-grain" />
          {admin ? (
            <>
              <Eyebrow className="relative">Admin console</Eyebrow>
              <p className="relative mt-4 max-w-[480px] text-balance font-display text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-white">
                Review conversions, payouts and publisher activity.
              </p>
              <div className="relative mt-8 grid max-w-[480px] grid-cols-2 gap-2.5">
                {ADMIN_FEATURES.map(({ label, icon: Icon }) => (
                  <div key={label} className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3">
                    <Icon className="h-4 w-4 text-[#B2A4FF]" />
                    <span className="text-[13.5px] font-medium text-white">{label}</span>
                  </div>
                ))}
              </div>
              <ChartCard className="absolute bottom-16 right-12" title="Revenue" value="$12,480" delta="+9%" />
            </>
          ) : (
            <>
              <Eyebrow className="relative">For publishers</Eyebrow>
              <p className="relative mt-4 max-w-[480px] text-balance font-display text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-white">
                Turn your traffic into <span className="mn-text-grad">revenue</span> with rewards.
              </p>
              <CheckList className="relative mt-7" items={["Free to join", "Your currency, rate and colours", "Paid by PayPal, wire transfer or crypto"]} />
              <div className="relative mt-auto h-[400px]">
                <div className="absolute left-[4%] top-4">
                  <PhoneOfferwall offers={[]} />
                </div>
                <EarningsCard className="absolute right-[2%] top-10" />
                <RewardToast className="absolute right-[6%] top-[250px]" />
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
