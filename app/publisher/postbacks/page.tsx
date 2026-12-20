import { redirect } from "next/navigation"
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
  const profile = await getPublisherProfile()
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
                ? "inline-flex items-center gap-1.5 rounded-full bg-oz-good/15 px-3 py-1.5 text-[14px] font-medium text-oz-good"
                : "inline-flex items-center gap-1.5 rounded-full bg-oz-warn/15 px-3 py-1.5 text-[14px] font-medium text-oz-warn"
            }
          >
            <span className={configured ? "h-2 w-2 rounded-full bg-oz-good" : "h-2 w-2 rounded-full bg-oz-warn"} />
            {configured ? "Live" : "Not set up yet"}
          </span>
        }
      />

      <ol className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex flex-1 items-stretch gap-2">
            <div className="flex flex-1 items-start gap-3 rounded-2xl border border-oz-ink/[0.07] bg-oz-ink/[0.025] p-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pz/15 text-pz-soft">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[14.5px] font-medium text-oz-ink">{title}</span>
                <span className="block text-[13.5px] text-oz-faint">{text}</span>
              </span>
            </div>
            {i < STEPS.length - 1 && <ArrowRight aria-hidden="true" className="hidden h-4 w-4 shrink-0 self-center text-oz-ghost sm:block" />}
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
