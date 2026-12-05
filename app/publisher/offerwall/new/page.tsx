import { redirect } from "next/navigation"
import { Screen, ScreenHeader } from "@/components/publisher/studio"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { getOfferwalls } from "@/app/actions/offerwall"
import { OfferwallSetup } from "@/components/publisher/offerwall-setup"

export default async function NewOfferwallPage() {
  const profile = await getPublisherProfile()

  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }

  // Enforce the 3-offerwall limit at the page level too
  const offerwalls = await getOfferwalls()
  if (offerwalls.length >= 3) {
    redirect("/publisher/offerwall")
  }

  return (
    <Screen>
      <div>
        <Link href="/publisher/offerwall" className="inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[13px] font-medium text-white/50 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Offerwalls
        </Link>
        <ScreenHeader className="mt-2" title="New offerwall" subtitle="Name it, choose your currency and colours, and you'll get an embed link right away." />
      </div>
      <OfferwallSetup />
    </Screen>
  )
}
