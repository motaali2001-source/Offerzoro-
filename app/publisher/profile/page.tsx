import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, BadgeCheck, Bell, Calendar, Check, LayoutGrid, LifeBuoy, Send, ShieldCheck, UserRound, Wallet, Webhook } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { EditProfileForm } from "@/components/publisher/edit-profile-form"
import { ContactsForm, NotificationSettings, SecurityPanel } from "@/components/publisher/account-settings"
import { loadAccountExtras } from "@/lib/publisher/account"
import { getRequestSession } from "@/lib/session"
import { Label, Ring, Screen, ScreenHeader, Surface } from "@/components/publisher/studio"
import { cn } from "@/lib/utils"

export const metadata = {
  title: "Profile | OfferZoro Publisher",
  description: "View and manage your publisher profile details.",
}

const TABS = [
  { id: "details", label: "Details", icon: UserRound },
  { id: "contacts", label: "Contacts", icon: Send },
  { id: "emails", label: "Emails", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
] as const
type Tab = (typeof TABS)[number]["id"]

export default async function PublisherProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  // Signed-out visitors go to sign-in instead of hitting an error.
  const [signedIn, profile] = await Promise.all([getRequestSession(), getPublisherProfile().catch(() => null)])
  if (!signedIn?.user) redirect("/sign-in")
  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }
  const { tab: tabParam } = await searchParams
  const tab: Tab = TABS.some((t) => t.id === tabParam) ? (tabParam as Tab) : "details"
  const session = await getRequestSession()
  const extras = await loadAccountExtras(session!.user.id, profile.id, session?.session.id ?? null)

  const publisherId = String(profile.visibleAffId || profile.id)
  const hasAddress = Boolean(profile.addressLine1 || profile.city || profile.postalCode || profile.country)
  const checks = [
    { label: "Company", done: !!profile.company },
    { label: "Website", done: !!profile.website },
    { label: "Phone", done: !!profile.phone },
    { label: "Address", done: hasAddress },
    { label: "Tax ID / VAT", done: !!profile.taxId },
    { label: "Messenger", done: !!(extras.contacts.telegram || extras.contacts.whatsapp || extras.contacts.skype) },
    { label: "Traffic", done: extras.trafficSources.length > 0 },
  ]
  const completed = checks.filter((c) => c.done).length

  return (
    <Screen>
      <ScreenHeader title="Profile" subtitle="Your details, how we reach you, which emails you get and where you're signed in." />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <Surface className="overflow-hidden">
            <div className="relative px-5 pb-5 pt-6 sm:px-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-24 h-64 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.35),transparent)]"
              />
              <div className="relative flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#8E73FF,#4B2FE0)] font-display text-[24px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
                  {profile.name?.charAt(0).toUpperCase() || "P"}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[19px] font-semibold tracking-[-0.02em] text-white">{profile.name}</p>
                  <p className="truncate text-[13px] text-white/50">{profile.email}</p>
                </div>
              </div>
              <div className="relative mt-5 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-white/[0.06] px-2.5 py-1 font-mono text-[12px] text-white/70">#{publisherId}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/15 px-2.5 py-1 text-[12px] font-medium capitalize text-[#3DDC97]">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {profile.status}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/60">
                  <Calendar className="h-3.5 w-3.5" />
                  Since {new Date(profile.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", timeZone: "UTC" })}
                </span>
              </div>
            </div>
            <div className="border-t border-white/[0.06] px-5 py-5 sm:px-6">
              <div className="flex items-center gap-4">
                <Ring value={completed} max={checks.length}>
                  {Math.round((completed / checks.length) * 100)}%
                </Ring>
                <div>
                  <p className="text-[14.5px] font-medium text-white">Profile complete</p>
                  <p className="text-[12.5px] text-white/45">
                    {completed} of {checks.length} details added
                  </p>
                </div>
              </div>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {checks.map((c) => (
                  <li
                    key={c.label}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px]",
                      c.done ? "bg-[#10B981]/[0.12] text-[#3DDC97]" : "bg-white/[0.05] text-white/45",
                    )}
                  >
                    {c.done && <Check className="h-3 w-3" strokeWidth={3} />}
                    {c.label}
                  </li>
                ))}
              </ul>
            </div>
          </Surface>

          <Surface className="hidden p-2 lg:block">
            <Label className="px-3 pb-1 pt-3">Shortcuts</Label>
            {[
              { href: "/publisher/payments", icon: Wallet, title: "Payments", text: "Withdrawals, transactions, payout method and schedule" },
              { href: "/publisher/offerwall", icon: LayoutGrid, title: "Offerwalls", text: "Your walls, look and integration" },
              { href: "/publisher/postbacks", icon: Webhook, title: "Postbacks", text: "Your URL, tests and delivery log" },
              { href: "/publisher/support", icon: LifeBuoy, title: "Support", text: "Chat with our team" },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="group flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-white/[0.04]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7C5CFF]/15 text-[#C2B6FF]">
                  <l.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium text-white">{l.title}</span>
                  <span className="block truncate text-[12.5px] text-white/45">{l.text}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-white/30 transition-colors group-hover:text-white" />
              </Link>
            ))}
          </Surface>
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-8">
          <nav aria-label="Profile sections" className="grid grid-cols-4 gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1 sm:inline-grid sm:w-auto">
            {TABS.map((t) => (
              <Link
                key={t.id}
                href={t.id === "details" ? "/publisher/profile" : `/publisher/profile?tab=${t.id}`}
                scroll={false}
                aria-current={tab === t.id ? "page" : undefined}
                className={cn(
                  "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-2 text-[13.5px] font-medium transition-colors sm:px-4",
                  tab === t.id ? "bg-white text-[#07080C]" : "text-white/60 hover:text-white",
                )}
              >
                <t.icon className="hidden h-4 w-4 sm:block" />
                {t.label}
              </Link>
            ))}
          </nav>

          {tab === "details" && (
            <EditProfileForm
              profile={{
                name: profile.name,
                company: profile.company,
                website: profile.website,
                phone: profile.phone,
                addressLine1: profile.addressLine1,
                addressLine2: profile.addressLine2,
                city: profile.city,
                state: profile.state,
                postalCode: profile.postalCode,
                country: profile.country,
                taxId: profile.taxId,
              }}
            />
          )}
          {tab === "contacts" && <ContactsForm initial={{ ...extras.contacts, trafficSources: extras.trafficSources }} />}
          {tab === "emails" && <NotificationSettings initial={extras.notify} email={profile.email} />}
          {tab === "security" && <SecurityPanel hasPassword={extras.hasPassword} google={extras.google} sessions={extras.sessions} />}
        </div>
      </div>
    </Screen>
  )
}
