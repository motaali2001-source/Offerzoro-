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
                ? "inline-flex items-center gap-1.5 rounded-full bg-[#E7F8F1] px-3 py-1.5 text-[13px] font-medium text-[#047857] ring-1 ring-inset ring-[#047857]/15"
                : "inline-flex items-center gap-1.5 rounded-full bg-[#FEF5E2] px-3 py-1.5 text-[13px] font-medium text-[#9A5B00] ring-1 ring-inset ring-[#9A5B00]/15"
            }
          >
            <span className={configured ? "h-2 w-2 rounded-full bg-[#10B981]" : "h-2 w-2 rounded-full bg-[#F59E0B]"} />
            {configured ? "Postback is set up" : "Not set up yet"}
          </span>
        }
      >
        <ol className="grid gap-2.5 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-3 rounded-xl border border-[#E8EAF0] bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F0FF] text-[#5B3DF5]">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold text-[#0F1222]">
                  {i + 1}. {title}
                </span>
                <span className="block text-[12.5px] text-[#5F6479]">{text}</span>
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
