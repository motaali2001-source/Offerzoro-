import { Screen, ScreenHeader, Surface } from "@/components/publisher/studio"
import { SupportChat } from "@/components/publisher/support-chat"

export const metadata = { title: "Support | OfferZoro Publisher" }

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams
  const openId = c && /^\d+$/.test(c) ? Number(c) : null
  return (
    <Screen>
      <ScreenHeader note="Support" title="Talk to us" subtitle="Questions about payouts, tracking, your offerwall or your account. Each chat goes straight to the right person on our team." />
      <Surface className="overflow-hidden">
        <SupportChat variant="page" openId={openId} />
      </Surface>
    </Screen>
  )
}
