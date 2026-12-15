import Link from "next/link"
import { FileUp, Webhook } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layout/page-header"
import { PostbackCenter } from "@/components/admin/postback-center"
import { OutboundPostbacks } from "@/components/admin/outbound-postbacks"
import { getOutboundPostbacks, getPostbackOverview } from "@/app/actions/postbacks"

export const dynamic = "force-dynamic"

export default async function PostbacksPage() {
  const [overview, outbound] = await Promise.all([getPostbackOverview(), getOutboundPostbacks()])
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Tracking"
        icon={Webhook}
        title="Postbacks"
        description="One postback URL for every network, every postback we send to publishers, a tester that shows exactly who a postback credits, and a log of every call."
        actions={
          <Button asChild variant="outline" className="gap-1.5">
            <Link href="/dashboard/missing-postbacks">
              <FileUp className="h-4 w-4" /> Upload missing postbacks
            </Link>
          </Button>
        }
      />
      <OutboundPostbacks initial={outbound} />
      <PostbackCenter initial={overview} />
    </div>
  )
}
