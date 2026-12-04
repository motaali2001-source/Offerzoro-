import { redirect } from "next/navigation"
import { getRequestSession } from '@/lib/session'
import { headers } from "next/headers"
import { Activity } from "lucide-react"
import { auth } from "@/lib/auth"
import { getPublisherProfile, searchPublisherConversions } from "@/app/actions/publisher"
import { PublisherConversionsTable } from "@/components/publisher/publisher-conversions-table"
import { PageHero } from "@/components/shared/ui-kit"

export default async function PublisherConversionsPage() {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")

  const profile = await getPublisherProfile()
  if (!profile || "error" in profile) redirect("/publisher")

  const conversions = await searchPublisherConversions({}, 200)

  return (
    <div className="portal-enter space-y-5">
      <PageHero
        eyebrow="Conversions"
        icon={Activity}
        title="Every action your traffic completes"
        description="See what's approved, what's still in review, and whether your postback reached your server."
      />
      <PublisherConversionsTable conversions={conversions} />
    </div>
  )
}
