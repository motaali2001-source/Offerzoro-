import { redirect } from "next/navigation"
import { CheckCircle2, Code2, Send, ShieldCheck, Webhook } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { PublisherPostbackForm } from "@/components/publisher/publisher-postback-form"
import { RecentPostbacks } from "@/components/publisher/recent-postbacks"
import { PageHero, Panel } from "@/components/shared/ui-kit"

export const metadata = {
  title: "Postbacks | OfferZoro Publisher",
  description: "Configure and monitor publisher server-to-server postbacks.",
}

const STEPS = [
  { icon: CheckCircle2, title: "A conversion is approved", text: "OfferZoro checks the action with the advertiser." },
  { icon: Send, title: "We call your URL", text: "Macros like {click_id} and {payout} are filled in." },
  { icon: ShieldCheck, title: "Your reply is saved", text: "Every response is logged below so you can check it." },
]

export default async function PublisherPostbacksPage() {
  const profile = await getPublisherProfile()
  if (!profile || profile.status !== "active") redirect("/publisher")
  const configured = !!profile.postbackUrl

  return (
    <div className="portal-enter space-y-5">
      <PageHero
        eyebrow="Postbacks"
        icon={Webhook}
        title="Send every conversion to your server"
        description="Add your tracker's postback URL and OfferZoro will call it the moment a conversion is approved."
        actions={
          <span
            className={
              configured
                ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[13px] font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/25"
                : "inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1.5 text-[13px] font-semibold text-amber-300 ring-1 ring-inset ring-amber-400/25"
            }
          >
            <span className={configured ? "h-2 w-2 rounded-full bg-emerald-400" : "h-2 w-2 rounded-full bg-amber-400"} />
            {configured ? "Postback is set up" : "Not set up yet"}
          </span>
        }
      >
        <ol className="grid gap-2.5 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-inset ring-white/10">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#C9C2FF]">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold text-white">
                  {i + 1}. {title}
                </span>
                <span className="block text-[12.5px] text-white/55">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </PageHero>

      <Panel title="Your postback URL" description="Save it, then send a test to make sure your tracker receives it." icon={Code2}>
        <PublisherPostbackForm currentUrl={profile.postbackUrl} />
      </Panel>

      <RecentPostbacks />
    </div>
  )
}
