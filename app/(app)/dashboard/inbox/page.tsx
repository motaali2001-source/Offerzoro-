import { Inbox, Mail } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { Badge } from "@/components/ui/badge"
import { listContactRequests, type ContactRequest } from "@/lib/contact"

export const dynamic = "force-dynamic"

const TOPIC_LABEL: Record<string, string> = {
  advertising: "Advertising",
  publishing: "Publishing",
  partnership: "Partnership",
  support: "Support",
  newsletter: "Newsletter",
  other: "Other",
}

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

export default async function InboxPage() {
  let requests: ContactRequest[] = []
  let failed = false
  try {
    requests = await listContactRequests()
  } catch (error) {
    console.error("[inbox] Could not load messages:", error)
    failed = true
  }
  const messages = requests.filter((r) => r.topic !== "newsletter")
  const subscribers = requests.filter((r) => r.topic === "newsletter")

  return (
    <div className="portal-enter space-y-6">
      <PageHeader
        eyebrow="System"
        icon={Inbox}
        title="Inbox"
        description="Messages from the Get in touch form on the website, and newsletter sign-ups."
      />

      <Panel title="Messages" description={`${messages.length} received`} bodyClassName="px-0 pb-0">
        {failed ? (
          <p className="px-5 pb-5 text-[14px] text-[#C2272D]">Couldn&apos;t load messages. Please refresh.</p>
        ) : messages.length === 0 ? (
          <EmptyState icon={Mail} title="No messages yet" description="When someone uses the contact form on your website, it shows up here." />
        ) : (
          <ul className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
            {messages.map((m) => (
              <li key={m.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-[14.5px] font-semibold text-[#0F1222]">{m.name}</p>
                  <a href={`mailto:${m.email}`} className="text-[13.5px] text-[#4C2EE6] hover:underline">
                    {m.email}
                  </a>
                  <Badge variant="secondary">{TOPIC_LABEL[m.topic] || m.topic}</Badge>
                  <span className="ml-auto text-[12.5px] text-[#8A8FA3]">{when(m.createdAt)}</span>
                </div>
                {(m.company || m.role || m.website || m.country) && (
                  <p className="mt-1 text-[13px] text-[#5F6479]">
                    {[m.role, m.company, m.country].filter(Boolean).join(" · ")}
                    {m.website && (
                      <>
                        {" · "}
                        <span className="break-all">{m.website}</span>
                      </>
                    )}
                  </p>
                )}
                {m.message && <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-[#1D2133]">{m.message}</p>}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Newsletter sign-ups" description={`${subscribers.length} subscribed`}>
        {subscribers.length === 0 ? (
          <p className="text-[13.5px] text-[#5F6479]">No sign-ups yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {subscribers.map((s) => (
              <Badge key={s.id} variant="outline">
                {s.email}
              </Badge>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}
