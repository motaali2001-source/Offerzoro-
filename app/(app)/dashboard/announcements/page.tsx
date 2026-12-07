import { Megaphone } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { AnnouncementsManager } from "@/components/admin/announcements-manager"
import { allAnnouncements } from "@/lib/ops/announcements"
import { can, requireArea } from "@/lib/ops/access"

export const dynamic = "force-dynamic"

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const [me, { new: isNew }] = await Promise.all([requireArea("announcements"), searchParams])
  const list = await allAnnouncements()
  return (
    <div className="portal-enter space-y-5">
      <PageHeader eyebrow="Publishers" icon={Megaphone} title="Announcements" description="Short news for publishers: new offers, payout changes, holidays. They see it on their home page and in their bell." />
      <AnnouncementsManager initial={list} canEdit={can(me.team, "announcements.manage")} autoFocus={isNew === "1"} />
    </div>
  )
}
