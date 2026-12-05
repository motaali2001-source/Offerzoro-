import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, BadgeCheck, Calendar, Check, Wallet, Webhook } from "lucide-react"
import { getPublisherProfile } from "@/app/actions/publisher"
import { EditProfileForm } from "@/components/publisher/edit-profile-form"
import { Label, Ring, Screen, ScreenHeader, Surface } from "@/components/publisher/studio"
import { cn } from "@/lib/utils"

export const metadata = {
  title: "Profile | OfferZoro Publisher",
  description: "View and manage your publisher profile details.",
}

export default async function PublisherProfilePage() {
  const profile = await getPublisherProfile()
  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }

  const publisherId = String(profile.visibleAffId || profile.id)
  const hasAddress = Boolean(profile.addressLine1 || profile.city || profile.postalCode || profile.country)
  const checks = [
    { label: "Company", done: !!profile.company },
    { label: "Website", done: !!profile.website },
    { label: "Phone", done: !!profile.phone },
    { label: "Address", done: hasAddress },
    { label: "Tax ID / VAT", done: !!profile.taxId },
  ]
  const completed = checks.filter((c) => c.done).length

  return (
    <Screen>
      <ScreenHeader title="Profile" subtitle="Your contact, billing and tax details. Keeping them current avoids payout delays." />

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

          <Surface className="p-2">
            <Label className="px-3 pb-1 pt-3">Shortcuts</Label>
            {[
              { href: "/publisher/payments", icon: Wallet, title: "Wallet", text: "Payout method and history" },
              { href: "/publisher/postbacks", icon: Webhook, title: "Postbacks", text: "Your URL, tests and delivery log" },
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

        <div className="lg:col-span-8">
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
        </div>
      </div>
    </Screen>
  )
}
