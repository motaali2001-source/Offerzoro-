import { Settings } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { SettingsForm } from "@/components/settings/settings-form"
import { GlobalPostbackCard } from "@/components/settings/global-postback-card"
import { SignInSetupCard } from "@/components/settings/sign-in-setup-card"
import { getConversionApproval, getPlatformDefaultCut, getGlobalPostbackUrl } from "@/app/actions/admin"
import { getSignInSetup } from "@/app/actions/sign-in-setup"

export default async function SettingsPage() {
  const [defaultCut, { url }, approvalMode, signInSetup] = await Promise.all([
    getPlatformDefaultCut(),
    getGlobalPostbackUrl(),
    getConversionApproval(),
    getSignInSetup(),
  ])

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="System"
        icon={Settings}
        title="Settings"
        description="Your margin, what happens when AdBreak confirms a conversion, the postback URL networks call, and how publishers sign in."
      />

      <GlobalPostbackCard initialUrl={url} />

      <SettingsForm initialDefaultCut={defaultCut} initialApprovalMode={approvalMode} />

      <SignInSetupCard setup={signInSetup} />
    </div>
  )
}
