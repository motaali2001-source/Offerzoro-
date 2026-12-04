import { Sparkles } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { OfferwallNav } from "@/components/offerwall-admin/offerwall-nav"
import { OfferControlPanel } from "@/components/offerwall-admin/offer-control-panel"
import { getOfferControl, getWallOptions } from "@/app/actions/offerwall-console"

export const dynamic = "force-dynamic"

export default async function OfferwallOffersPage() {
  const [control, walls] = await Promise.all([getOfferControl({ wallId: null }), getWallOptions()])
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Offerwalls"
        icon={Sparkles}
        title="Offers & boosts"
        description="Rules here apply to every wall. To change one wall only, open it and use its Offers & boosts tab."
      />
      <OfferwallNav active="offers" />
      <OfferControlPanel wallId={null} walls={walls} initial={control} />
    </div>
  )
}
