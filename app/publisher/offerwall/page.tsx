import { redirect } from "next/navigation"
import { LayoutGrid } from "lucide-react"
import { HeroStat, HeroStats, PageHero } from "@/components/shared/ui-kit"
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
  
  return (
    <div className="portal-enter space-y-5">
      <PageHero
        eyebrow="Offerwall"
        icon={LayoutGrid}
        title="Your own rewards wall"
        description="Give your users a branded wall of offers. They earn your currency, you earn on every completion."
      >
        <HeroStats>
          <HeroStat label="Offerwalls" value={`${offerwalls.length} of 3`} />
          <HeroStat label="Views" value={offerwalls.reduce((s, o) => s + (o.totalImpressions || 0), 0).toLocaleString("en-US")} />
          <HeroStat label="Clicks" value={offerwalls.reduce((s, o) => s + (o.totalClicks || 0), 0).toLocaleString("en-US")} />
          <HeroStat label="Conversions" value={offerwalls.reduce((s, o) => s + (o.totalConversions || 0), 0).toLocaleString("en-US")} tone="good" />
        </HeroStats>
      </PageHero>
      {offerwalls.length > 0 ? <OfferwallList offerwalls={offerwalls} /> : <OfferwallSetup />}
    </div>
  )
}
