import { UsersRound } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { TeamManager } from "@/components/admin/team-manager"
import { getTeam } from "@/app/actions/team"
import { requireArea } from "@/lib/ops/access"

export const dynamic = "force-dynamic"

export default async function TeamPage() {
  await requireArea("team")
  const data = await getTeam()
  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Admin"
        icon={UsersRound}
        title="Team"
        description="Invite admins and choose what each one can do. Support chats go to the right person automatically, based on their role and who is online."
      />
      <TeamManager initial={data} />
    </div>
  )
}
