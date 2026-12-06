import { redirect } from "next/navigation"
import { getRequestSession } from '@/lib/session'
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { getPublisherProfile, searchPublisherConversions } from "@/app/actions/publisher"
import { PublisherConversionsTable } from "@/components/publisher/publisher-conversions-table"
import { ReportsHeader } from "@/components/publisher/reports-header"
import { Screen } from "@/components/publisher/studio"

export default async function PublisherConversionsPage({ searchParams }: { searchParams: Promise<{ q?: string; open?: string }> }) {
  const { q, open } = await searchParams
  const query = (q || "").trim().slice(0, 120)
  const openId = open && /^\d{1,10}$/.test(open) ? Number(open) : null
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")

  const profile = await getPublisherProfile()
  if (!profile || "error" in profile) redirect("/publisher")

  const conversions = await searchPublisherConversions({}, 200)

  return (
    <Screen>
      <ReportsHeader active="/publisher/conversions" />
      <PublisherConversionsTable conversions={conversions} initialQuery={query} initialOpenId={openId} />
    </Screen>
  )
}
