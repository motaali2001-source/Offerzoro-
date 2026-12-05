import { redirect } from "next/navigation"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MetricStrip, Screen, ScreenHeader } from "@/components/publisher/studio"
import { getPublisherProfile } from "@/app/actions/publisher"
import { getOfferwalls } from "@/app/actions/offerwall"
import { OfferwallSetup } from "@/components/publisher/offerwall-setup"
import { OfferwallList } from "@/components/publisher/offerwall-list"

export default async function OfferwallPage() {
  const profile = await getPublisherProfile()
  
  if (!profile) {
    redirect("/publisher")
  }
  
  if (profile.status !== 'active') {
    redirect("/publisher")
  }
  
  const offerwalls = await getOfferwalls()
  
  const views = offerwalls.reduce((sum, o) => sum + (o.totalImpressions || 0), 0)
  const clicks = offerwalls.reduce((sum, o) => sum + (o.totalClicks || 0), 0)
  const conversions = offerwalls.reduce((sum, o) => sum + (o.totalConversions || 0), 0)
  const canCreate = offerwalls.length < 3

  return (
    <Screen>
      <ScreenHeader
        title="Offerwalls"
        subtitle="Branded walls of offers for your app or site. Your users earn your currency; you earn on every completion."
        actions={
          offerwalls.length > 0 ? (
            <>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12.5px] text-white/60">{offerwalls.length} of 3 used</span>
              {canCreate && (
                <Button asChild variant="bright" className="h-10 rounded-full px-5 font-semibold">
                  <Link href="/publisher/offerwall/new">
                    <Plus /> New offerwall
                  </Link>
                </Button>
              )}
            </>
          ) : null
        }
      />
      {offerwalls.length > 0 ? (
        <>
          <MetricStrip
            items={[
              { label: "Views", value: views.toLocaleString("en-US") },
              { label: "Clicks", value: clicks.toLocaleString("en-US") },
              { label: "Conversions", value: conversions.toLocaleString("en-US"), tone: "good" },
              { label: "Click rate", value: `${views > 0 ? ((clicks / views) * 100).toFixed(1) : "0.0"}%` },
            ]}
          />
          <OfferwallList offerwalls={offerwalls} />
        </>
      ) : (
        <OfferwallSetup />
      )}
    </Screen>
  )
}
