import { MousePointerClick } from "lucide-react"
import { Suspense } from "react"
import { getClicks, getConversions, getAffiliates, getOffers } from "@/app/actions/tracking"
import { PageHeader } from "@/components/layout/page-header"
import { TrackingTabs } from "@/components/tracking/tracking-tabs"
import { Skeleton } from "@/components/ui/skeleton"

export default function TrackingPage() {
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Offers & traffic"
        icon={MousePointerClick}
        title="Clicks & tracking"
        description="Every tracked click and conversion, with the publisher and offer behind it."
      />

      <Suspense fallback={<Skeleton className="h-[600px] rounded-[24px]" />}>
        <TrackingContent />
      </Suspense>
    </div>
  )
}

async function TrackingContent() {
  const [clicks, conversions, affiliates, offers] = await Promise.all([
    getClicks(),
    getConversions(),
    getAffiliates(),
    getOffers(),
  ])
  
  return (
    <TrackingTabs 
      clicks={clicks} 
      conversions={conversions}
      affiliates={affiliates}
      offers={offers}
    />
  )
}
