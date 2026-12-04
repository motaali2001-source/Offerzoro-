import { ClipboardList } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { PublishersManager } from "@/components/admin/publishers-manager"

export default function RequestsPage() {
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Approvals"
        icon={ClipboardList}
        title="Publisher applications"
        description="Review who's asking to join. Approved publishers can use the portal right away."
      />
      <PublishersManager view="pending" />
    </div>
  )
}
