import { redirect } from "next/navigation"
import { getRequestSession } from "@/lib/session"
import { ArrowRight, CheckCircle2, Send, ShieldCheck } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { PublisherPostbackForm } from "@/components/publisher/publisher-postback-form"
import { RecentPostbacks } from "@/components/publisher/recent-postbacks"
import { Screen, ScreenHeader, Surface } from "@/components/publisher/studio"

export const metadata = {
  title: "Postbacks | OfferZoro Publisher",
  description: "Configure and monitor publisher server-to-server postbacks.",
}

const STEPS = [
  { icon: CheckCircle2, title: "A conversion is approved", text: "OfferZoro checks the action with the advertiser." },
  { icon: Send, title: "We call your URL", text: "Macros like {click_id} and {payout} are filled in." },
  { icon: ShieldCheck, title: "We retry until it lands", text: "No 2xx answer? We try again for 36 hours. Every reply is logged below." },
]

export default async function PublisherPostbacksPage() {
  // Signed-out visitors go to sign-in instead of hitting an error.
  const [signedIn, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!signedIn?.user) redirect("/sign-in")
  if (!profile || profile.status !== "active") redirect("/publisher")
  const configured = !!profile.postbackUrl

  return (
    <Screen>
      <ScreenHeader
        title="Postbacks"
        subtitle="Add your tracker's postback URL and OfferZoro calls it the moment one of your conversions is approved."
        actions={
          <span
            className={
              configured
                ? "inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-3 py-1.5 text-[13px] font-medium text-[#3DDC97]"
                : "inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/15 px-3 py-1.5 text-[13px] font-medium text-[#F6C454]"
            }
          >
            <span className={configured ? "h-2 w-2 rounded-full bg-[#3DDC97]" : "h-2 w-2 rounded-full bg-[#F6C454]"} />
            {configured ? "Live" : "Not set up yet"}
          </span>
        }
      />

      <ol className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex flex-1 items-stretch gap-2">
            <div className="flex flex-1 items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7C5CFF]/15 text-[#C2B6FF]">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-medium text-white">{title}</span>
                <span className="block text-[12.5px] text-white/45">{text}</span>
              </span>
            </div>
            {i < STEPS.length - 1 && <ArrowRight aria-hidden="true" className="hidden h-4 w-4 shrink-0 self-center text-white/25 sm:block" />}
          </li>
        ))}
      </ol>

      <Surface className="p-5 sm:p-6">
        <PublisherPostbackForm currentUrl={profile.postbackUrl} />
      </Surface>

      <RecentPostbacks />
    </Screen>
  )
}
