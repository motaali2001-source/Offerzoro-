import { Network } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { Suspense } from "react"
import { NetworkHub } from "@/components/admin/network-hub"
import { Skeleton } from "@/components/ui/skeleton"
import { getNetworkHub } from "@/app/actions/network-hub"

export const dynamic = "force-dynamic"

async function HubData() {
  const hub = await getNetworkHub()
  return <NetworkHub entries={hub.entries} totals={hub.totals} />
}

export default function NetworksPage() {
  return (
    <div className="portal-enter space-y-6">
      <PageHeader
        eyebrow="Offers & traffic"
        icon={Network}
        title="Networks"
        description="Where OfferZoro's offers come from: AdBreak Media, Torox, Traffic Icon, Lootably and GemiAd. Connect a network, sync its offers or add Traffic Icon offers by hand, pause it (its offers leave every wall and the daily sync skips it), or copy its postback URL."
      />

      <Suspense fallback={<Skeleton className="h-[520px] rounded-2xl" />}>
        <HubData />
      </Suspense>
    </div>
  )
}
