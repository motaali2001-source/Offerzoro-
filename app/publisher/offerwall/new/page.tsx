import { redirect } from "next/navigation"
import { getRequestSession } from "@/lib/session"
import { Screen, ScreenHeader } from "@/components/publisher/studio"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { getOfferwalls } from "@/app/actions/offerwall"
import { OfferwallSetup } from "@/components/publisher/offerwall-setup"
import { getWallRules } from "@/lib/ops/wall-rules"
import { getOfferwallDefaults } from "@/lib/ops/wall-defaults"

export default async function NewOfferwallPage() {
  // Signed-out visitors go to sign-in instead of hitting an error.
  const [signedIn, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!signedIn?.user) redirect("/sign-in")

  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }

  // The admin's wall limit, enforced here and when creating.
  const [offerwalls, rules, defaults] = await Promise.all([getOfferwalls(), getWallRules(), getOfferwallDefaults()])
  if (offerwalls.length >= rules.maxWalls) {
    redirect("/publisher/offerwall")
  }

  return (
    <Screen>
      <div>
        <Link href="/publisher/offerwall" className="inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[13px] font-medium text-white/50 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Offerwalls
        </Link>
        <ScreenHeader className="mt-2" title="Create your offerwall" subtitle="Four quick steps: name it, set the rewards, pick a look, and you get an embed link." />
      </div>
      <OfferwallSetup rules={rules} defaultRate={defaults.defaultPointsPerDollar} />
    </Screen>
  )
}
