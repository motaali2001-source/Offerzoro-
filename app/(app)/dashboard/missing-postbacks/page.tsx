import { FileUp } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { MissingPostbacks } from "@/components/admin/missing-postbacks"
import { getMissingPostbackSetup } from "@/app/actions/missing-postbacks"

export const dynamic = "force-dynamic"
// Each batch of rows is one server call; give a slow database room.
export const maxDuration = 60

export default async function MissingPostbacksPage() {
  const setup = await getMissingPostbackSetup()
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Tracking"
        icon={FileUp}
        title="Missing postbacks"
        description="When a network's postback never reached OfferZoro, or a publisher's or offerwall's postback didn't go through, upload the network's report here. Missing conversions are credited and every postback still owed is sent, for all offerwalls."
      />
      <MissingPostbacks setup={setup} />
    </div>
  )
}
