import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { currentPublisher, smartLinkUrl } from "@/lib/panel/current"
import { smartPreview, smartStats } from "@/lib/smart-link"
import { SmartLinkPanel } from "@/components/publisher/smart-link-panel"
import { Screen, ScreenHeader } from "@/components/publisher/studio"

export const metadata = { title: "Smart link | OfferZoro Publisher" }

export default async function SmartLinkPage() {
  const pub = await currentPublisher().catch(() => null)
  if (!pub) redirect("/publisher")

  const [stats, preview] = await Promise.all([smartStats(pub.id), smartPreview(pub.id, "US", "android")])

  return (
    <Screen>
      <div>
        <Link href="/publisher/offers" className="inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[14px] font-medium text-oz-muted hover:text-oz-ink">
          <ArrowLeft className="h-4 w-4" /> Offers
        </Link>
        <ScreenHeader
          className="mt-2"
          title="Smart link"
          subtitle="One link for all your traffic. We send each visitor to the offer most likely to earn you the most, and track it like any of your links."
        />
      </div>
      <SmartLinkPanel url={smartLinkUrl(pub)} stats={stats} initialPreview={preview} />
    </Screen>
  )
}
