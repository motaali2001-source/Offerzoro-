import { redirect } from "next/navigation"
import { PageHero } from "@/components/shared/ui-kit"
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
    <div className="portal-enter space-y-5">
      <PageHero
        size="compact"
        kicker={
          <Link href="/publisher/offerwall" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5F6479] hover:text-[#0F1222]">
            <ArrowLeft className="h-4 w-4" /> All offerwalls
          </Link>
        }
        title="Create an offerwall"
        description="Name it, pick your currency and colours, and you'll get an embed link right away."
      />
      <OfferwallSetup />
    </div>
  )
}
