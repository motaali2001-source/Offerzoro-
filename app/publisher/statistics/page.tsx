import { redirect } from "next/navigation"
import { getRequestSession } from '@/lib/session'
import { headers } from "next/headers"
import { BarChart3 } from "lucide-react"
import { auth } from "@/lib/auth"
import { getPublisherProfile } from "@/app/actions/publisher"
import { StatisticsDashboard } from "@/components/publisher/statistics-dashboard"
import { PageHero } from "@/components/shared/ui-kit"

export default async function StatisticsPage() {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")

  const profile = await getPublisherProfile()
  if (!profile || "error" in profile) redirect("/publisher")

  return (
    <div className="portal-enter space-y-5">
      <PageHero
        eyebrow="Statistics"
        icon={BarChart3}
        title="Understand what moves your earnings"
        description="Pick a range to see clicks, conversions and earnings, and which offers and countries perform best."
      />
      <StatisticsDashboard />
    </div>
  )
}
