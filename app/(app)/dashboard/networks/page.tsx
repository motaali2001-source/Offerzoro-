import { Network } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { Suspense } from "react"
import { NetworkHub } from "@/components/admin/network-hub"
import { Skeleton } from "@/components/ui/skeleton"
import { getNetworkHub } from "@/app/actions/network-hub"
import { getAutoSyncStatus, SYNC_EVERY_MINUTES } from "@/lib/networks/auto-sync"
import { RefreshCw } from "lucide-react"

export const dynamic = "force-dynamic"

function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (min < 1) return "just now"
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

async function HubData() {
  const [hub, auto] = await Promise.all([getNetworkHub(), getAutoSyncStatus()])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-[#0C0C12] px-4 py-3 text-[13.5px] text-[#A3A1B5] ring-1 ring-white/[0.09]">
        <RefreshCw className="h-4 w-4 text-[#B9A9FF]" />
        <span className="font-semibold text-[#ECEBF5]">Offers sync automatically every {SYNC_EVERY_MINUTES} minutes.</span>
        {auto ? (
          <span>
            Last run {ago(auto.at)}: {auto.synced} new, {auto.updated} updated
            {auto.errors.length ? <span className="text-[#FF8A80]"> · {auto.errors.join(" · ")}</span> : null}
          </span>
        ) : (
          <span>The first automatic run hasn&apos;t happened yet.</span>
        )}
      </div>
      <NetworkHub entries={hub.entries} totals={hub.totals} />
    </div>
  )
}

export default function NetworksPage() {
  return (
    <div className="portal-enter space-y-6">
      <PageHeader
        eyebrow="Offers & traffic"
        icon={Network}
        title="Networks"
        description="Where OfferZoro's offers come from: AdBreak Media, Torox, Traffic Icon, Lootably and GemiAd. Connect a network, sync its offers or add Traffic Icon offers by hand, pause it (its offers leave every wall and the automatic sync skips it), or copy its postback URL."
      />

      <Suspense fallback={<Skeleton className="h-[520px] rounded-2xl" />}>
        <HubData />
      </Suspense>
    </div>
  )
}
