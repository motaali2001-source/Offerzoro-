import { Users } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { OfferwallNav } from "@/components/offerwall-admin/offerwall-nav"
import { UsersPanel } from "@/components/offerwall-admin/users-panel"
import { getOfferwallUsers } from "@/app/actions/offerwall-console"

export const dynamic = "force-dynamic"

export default async function OfferwallUsersPage() {
  const data = await getOfferwallUsers({ wallId: null })
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Offerwalls"
        icon={Users}
        title="Users & blocks"
        description="Everyone using a publisher's wall, with warning signs for fraud. Block a user or IP on one wall or on all of them."
      />
      <OfferwallNav active="users" />
      <UsersPanel wallId={null} initial={data} />
    </div>
  )
}
