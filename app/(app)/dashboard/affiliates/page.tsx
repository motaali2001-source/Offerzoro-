import Link from "next/link"
import { UserPlus, Users } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { PublishersManager } from "@/components/admin/publishers-manager"
import { Button } from "@/components/ui/button"

export default function PublishersPage() {
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Publishers"
        icon={Users}
        title="Every publisher on OfferZoro"
        description="Approve new sign-ups, open any account, or sign in as a publisher to see exactly what they see."
        actions={
          <Button asChild variant="white">
            <Link href="/dashboard/affiliates/new">
              <UserPlus /> Add publisher
            </Link>
          </Button>
        }
      />
      <PublishersManager view="all" />
    </div>
  )
}
