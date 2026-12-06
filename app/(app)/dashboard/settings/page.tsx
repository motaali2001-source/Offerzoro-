import { Settings } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { SettingsForm } from "@/components/settings/settings-form"
import { GlobalPostbackCard } from "@/components/settings/global-postback-card"
import { getConversionApproval, getPlatformDefaultCut, getGlobalPostbackUrl } from "@/app/actions/admin"

export default async function SettingsPage() {
  const [defaultCut, { url }, approvalMode] = await Promise.all([getPlatformDefaultCut(), getGlobalPostbackUrl(), getConversionApproval()])

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="System"
        icon={Settings}
        title="Settings"
        description="Your margin, what happens when AdBreak confirms a conversion, and the postback URL networks call."
      />

      <GlobalPostbackCard initialUrl={url} />

      <SettingsForm initialDefaultCut={defaultCut} initialApprovalMode={approvalMode} />
    </div>
  )
}
