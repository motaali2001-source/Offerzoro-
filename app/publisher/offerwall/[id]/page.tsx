import { redirect, notFound } from "next/navigation"
import { getPublisherProfile } from "@/app/actions/publisher"
import { getOfferwallById, getOfferwallStats } from "@/app/actions/offerwall"
import { OfferwallDashboard } from "@/components/publisher/offerwall-dashboard"

export default async function OfferwallDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const profile = await getPublisherProfile()

  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }

  const { id } = await params
  const offerwallId = parseInt(id, 10)
  if (Number.isNaN(offerwallId)) notFound()

  const offerwall = await getOfferwallById(offerwallId)
  if (!offerwall) notFound()

  const stats = await getOfferwallStats(offerwallId)

  return (
    <div className="portal-enter">
      <OfferwallDashboard offerwall={offerwall} stats={stats} />
    </div>
  )
}
