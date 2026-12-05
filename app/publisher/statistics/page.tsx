import { redirect } from "next/navigation"
import { getRequestSession } from '@/lib/session'
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { getPublisherProfile } from "@/app/actions/publisher"
import { StatisticsDashboard } from "@/components/publisher/statistics-dashboard"
import { ReportsHeader } from "@/components/publisher/reports-header"
import { Screen } from "@/components/publisher/studio"

export default async function StatisticsPage() {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")

  const profile = await getPublisherProfile()
  if (!profile || "error" in profile) redirect("/publisher")

  return (
    <Screen>
      <ReportsHeader active="/publisher/statistics" />
      <StatisticsDashboard />
    </Screen>
  )
}
