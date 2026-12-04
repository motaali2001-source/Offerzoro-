import { Settings } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { SettingsForm } from "@/components/settings/settings-form"
import { GlobalPostbackCard } from "@/components/settings/global-postback-card"
import { getPlatformDefaultCut, getGlobalPostbackUrl } from "@/app/actions/admin"

export default async function SettingsPage() {
  const defaultCut = await getPlatformDefaultCut()
  const { url } = await getGlobalPostbackUrl()

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="System"
        icon={Settings}
        title="Settings"
        description="Your platform cut, the inbound postback URL networks call, and general preferences."
      />

      <GlobalPostbackCard initialUrl={url} />

      <SettingsForm initialDefaultCut={defaultCut} />
    </div>
  )
}
