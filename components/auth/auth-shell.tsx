import Link from "next/link"
import type { ReactNode } from "react"
import { BadgeCheck, CreditCard, Network, ShieldCheck, Users } from "lucide-react"
import { BrandLockup } from "@/components/home/brand"
import { CheckList } from "@/components/marketing/primitives"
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
    <main className="site min-h-svh bg-white font-sans text-[#0F1222] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <section className="flex min-h-svh flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="OfferZoro home" className="w-fit">
            <BrandLockup tone="dark" />
          </Link>
          <Link href="/" className="text-[13.5px] font-medium text-[#5F6479] hover:text-[#0F1222]">
            Back to website
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#8A8FA3]">
          <span>© {new Date().getFullYear()} OfferZoro</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:text-[#0F1222]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#0F1222]">
              Terms
            </Link>
            <Link href="/contact" className="hover:text-[#0F1222]">
              Contact
            </Link>
          </span>
        </div>
      </section>

      <section className="hidden p-3 lg:block">
        <div className="mist-panel relative flex h-full min-h-[680px] flex-col overflow-hidden rounded-[28px] border border-[#E8EAF0] px-12 pt-14">
          {admin ? (
            <>
              <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[#5B3DF5]">Admin console</p>
              <p className="mt-3 max-w-[460px] text-balance text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#0F1222]">
                Run the whole marketplace from one place.
              </p>
              <div className="mt-8 grid max-w-[480px] grid-cols-2 gap-2.5">
                {ADMIN_FEATURES.map(({ label, icon: Icon }) => (
                  <div key={label} className="flex items-center gap-2.5 rounded-xl border border-[#E8EAF0] bg-white px-3.5 py-3">
                    <Icon className="h-4 w-4 text-[#5B3DF5]" />
                    <span className="text-[13.5px] font-medium text-[#0F1222]">{label}</span>
                  </div>
                ))}
              </div>
              <ChartCard className="absolute bottom-16 right-12" title="Revenue" value="$12,480" delta="+9%" />
            </>
          ) : (
            <>
              <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[#5B3DF5]">For publishers</p>
              <p className="mt-3 max-w-[460px] text-balance text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#0F1222]">
                Turn your traffic into revenue with rewards.
              </p>
              <CheckList className="mt-6" items={["Free to join", "Your currency, rate and colors", "Paid by PayPal, wire transfer or crypto"]} />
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
