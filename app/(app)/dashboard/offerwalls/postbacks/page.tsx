import { Send } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { OfferwallNav } from "@/components/offerwall-admin/offerwall-nav"
import { RewardPostbacksPanel } from "@/components/offerwall-admin/reward-postbacks-panel"
import { getRewardPostbacks } from "@/app/actions/offerwall-console"

export const dynamic = "force-dynamic"

export default async function OfferwallPostbacksPage() {
  const data = await getRewardPostbacks({ wallId: null })
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Offerwalls"
        icon={Send}
        title="Reward postbacks"
        description="Calls to publishers' servers that credit their users. See which failed and send them again."
      />
      <OfferwallNav active="postbacks" />
      <RewardPostbacksPanel wallId={null} initial={data} />
    </div>
  )
}
