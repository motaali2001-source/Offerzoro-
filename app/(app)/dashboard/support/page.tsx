import { Suspense } from "react"
import { MessagesSquare } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { SupportInbox } from "@/components/admin/support-inbox"
import { SupportNameBar } from "@/components/admin/support-name"
import { requireArea, TEAM_INFO } from "@/lib/ops/access"

export const dynamic = "force-dynamic"

export default async function SupportPage() {
  const me = await requireArea("support")
  return (
    <div className="portal-enter space-y-4">
      <PageHeader
        eyebrow="Publishers"
        icon={MessagesSquare}
        title="Support chats"
        description={`Chats are routed by topic: payments to Finance, tracking to Offers & tracking, everything else to Support. You're on ${TEAM_INFO[me.team].label}${me.available ? "" : " and set to Away, so new chats skip you"}.`}
      />
      <SupportNameBar userId={me.userId} initial={me.supportName} />
      <Suspense>
        <SupportInbox me={{ userId: me.userId, team: me.team, name: me.name }} />
      </Suspense>
    </div>
  )
}
