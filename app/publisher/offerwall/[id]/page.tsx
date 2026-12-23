import { redirect, notFound } from "next/navigation"
import { getRequestSession } from "@/lib/session"
import { getPublisherProfile } from "@/app/actions/publisher"
import { getOfferwallById, getOfferwallStats } from "@/app/actions/offerwall"
import { OfferwallDashboard } from "@/components/publisher/offerwall-dashboard"
import { getWallRules, wallReview } from "@/lib/ops/wall-rules"

export default async function OfferwallDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ setup?: string }>
}) {
  // Signed-out visitors go to sign-in instead of hitting an error.
  const [signedIn, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!signedIn?.user) redirect("/sign-in")

  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }

  const { id } = await params
  const offerwallId = parseInt(id, 10)
  if (Number.isNaN(offerwallId)) notFound()

  const offerwall = await getOfferwallById(offerwallId)
  if (!offerwall) notFound()

  const [stats, review, rules] = await Promise.all([getOfferwallStats(offerwallId), wallReview(offerwallId), getWallRules()])

  return (
    <div className="portal-enter">
      <OfferwallDashboard offerwall={offerwall} stats={stats} review={review} rules={rules} setup={(await searchParams).setup} />
    </div>
  )
}
