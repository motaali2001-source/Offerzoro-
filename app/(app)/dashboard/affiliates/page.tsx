import { Users } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { PublishersManager } from "@/components/admin/publishers-manager"
import { CopySignUpLink } from "@/components/admin/copy-signup-link"
import { can, requireArea } from "@/lib/ops/access"

const STATUSES = new Set(["active", "pending", "suspended", "rejected"])

export default async function PublishersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ status }, me] = await Promise.all([searchParams, requireArea("publishers")])
  const perms = {
    manage: can(me.team, "publishers.manage"),
    hold: can(me.team, "publishers.hold"),
    adjust: can(me.team, "balance.adjust"),
    impersonate: can(me.team, "publishers.impersonate"),
    message: true,
  }
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Publishers"
        icon={Users}
        title="Every publisher on OfferZoro"
        description="Approve new sign-ups, open any account, or sign in as a publisher to see exactly what they see."
        actions={<CopySignUpLink variant="white" />}
      />
      <PublishersManager initialStatus={status && STATUSES.has(status) ? status : ""} perms={perms} />
    </div>
  )
}
