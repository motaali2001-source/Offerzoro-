import Link from "next/link"
import { ArrowRight, Settings, Trophy, Users, Wallet, Webhook } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { SettingsForm } from "@/components/settings/settings-form"
import { SignInSetupCard } from "@/components/settings/sign-in-setup-card"
import { getConversionApproval, getPlatformDefaultCut } from "@/app/actions/admin"
import { getSignInSetup } from "@/app/actions/sign-in-setup"
import { EmailLogPanel } from "@/components/admin/email-log-panel"
import { recentEmails } from "@/lib/email-log"

export default async function SettingsPage() {
  const [defaultCut, approvalMode, signInSetup, emailLog] = await Promise.all([
    getPlatformDefaultCut(),
    getConversionApproval(),
    getSignInSetup(),
    recentEmails(25).catch((error) => {
      console.error("[settings] email log:", error)
      return null
    }),
  ])

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="System"
        icon={Settings}
        title="Settings"
        description="Your margin, whether conversions wait for your review, how publishers sign in, and how fast emails go out."
      />

      <SettingsForm initialDefaultCut={defaultCut} initialApprovalMode={approvalMode} />

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { href: "/dashboard/payouts?tab=settings", icon: Wallet, title: "Payout schedule, minimums and hold", text: "Payout days, each method's minimum and fee, and how long new earnings wait." },
          { href: "/dashboard/postbacks", icon: Webhook, title: "Postback URL for networks", text: "Copy it, change the token or test it." },
          { href: "/dashboard/programs", icon: Trophy, title: "Levels and referrals", text: "Publisher levels, their bonuses and referral rates." },
          { href: "/dashboard/team", icon: Users, title: "Team and roles", text: "Who can sign in to the admin and what each person can do." },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex items-center gap-3 rounded-2xl bg-[#0C0C12] px-5 py-4 ring-1 ring-white/[0.09] transition-colors hover:bg-white/[0.025]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B6CFF]/[0.14] text-[#B9A9FF]">
              <l.icon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold text-[#ECEBF5]">{l.title}</span>
              <span className="block text-[13px] text-[#A3A1B5]">{l.text}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#8A889C]" />
          </Link>
        ))}
      </div>

      <SignInSetupCard setup={signInSetup} />

      <EmailLogPanel log={emailLog} />
    </div>
  )
}
