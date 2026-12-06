import Link from "next/link"
import { ArrowRight, Settings, Webhook } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { SettingsForm } from "@/components/settings/settings-form"
import { SignInSetupCard } from "@/components/settings/sign-in-setup-card"
import { getConversionApproval, getPlatformDefaultCut } from "@/app/actions/admin"
import { getSignInSetup } from "@/app/actions/sign-in-setup"

export default async function SettingsPage() {
  const [defaultCut, approvalMode, signInSetup] = await Promise.all([getPlatformDefaultCut(), getConversionApproval(), getSignInSetup()])

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="System"
        icon={Settings}
        title="Settings"
        description="Your margin, what happens when AdBreak confirms a conversion, and how publishers sign in."
      />

      <SettingsForm initialDefaultCut={defaultCut} initialApprovalMode={approvalMode} />

      <Link
        href="/dashboard/postbacks"
        className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4 ring-1 ring-[#0F1222]/[0.06] transition-colors hover:bg-[#F9FAFB]"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEEBFF] text-[#4C2EE6]">
          <Webhook className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-semibold text-[#0F1222]">Postback URL for networks</span>
          <span className="block text-[13px] text-[#5F6479]">Copy it, change the token or test it on the Postbacks page.</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-[#8A8FA3]" />
      </Link>

      <SignInSetupCard setup={signInSetup} />
    </div>
  )
}
