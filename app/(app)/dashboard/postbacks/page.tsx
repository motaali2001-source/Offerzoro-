import { Webhook } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { PostbackCenter } from "@/components/admin/postback-center"
import { getPostbackOverview } from "@/app/actions/postbacks"

export const dynamic = "force-dynamic"

export default async function PostbacksPage() {
  const overview = await getPostbackOverview()
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Tracking"
        icon={Webhook}
        title="Postbacks"
        description="One postback URL for every network, a tester that shows exactly who a postback credits, and a log of every call."
      />
      <PostbackCenter initial={overview} />
    </div>
  )
}
