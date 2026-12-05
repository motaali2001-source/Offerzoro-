import { redirect } from "next/navigation"
import { getPublisherProfile, getPublisherStats } from "@/app/actions/publisher"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { EditProfileForm } from "@/components/publisher/edit-profile-form"
import Link from "next/link"
import { User, Mail, Building2, Globe, Phone, MapPin, BadgeCheck, Calendar, Hash, Webhook, ArrowUpRight } from "lucide-react"

export const metadata = {
  title: "Profile | OfferZoro Publisher",
  description: "View and manage your publisher profile details.",
}

export default async function PublisherProfilePage() {
  const profile = await getPublisherProfile()
  if (!profile || profile.status !== "active") {
    redirect("/publisher")
  }

  const affiliateId = String(profile.id)
  const addressParts = [
    profile.addressLine1,
    profile.addressLine2,
    [profile.city, profile.state].filter(Boolean).join(", "),
    profile.postalCode,
    profile.country,
  ].filter(Boolean)
  const fullAddress = addressParts.length ? addressParts.join("\n") : null

  const details: { icon: typeof User; label: string; value: string | null }[] = [
    { icon: User, label: "Full Name", value: profile.name },
    { icon: Mail, label: "Email", value: profile.email },
    { icon: Building2, label: "Company", value: profile.company || null },
    { icon: Globe, label: "Website", value: profile.website || null },
    { icon: Phone, label: "Phone", value: profile.phone || null },
    { icon: Hash, label: "Tax ID / VAT", value: profile.taxId || null },
  ]

  return (
    <div className="portal-enter space-y-5">
        {/* Identity */}
        {(() => {
          const checks = [
            { label: "Company", done: !!profile.company },
            { label: "Website", done: !!profile.website },
            { label: "Phone", done: !!profile.phone },
            { label: "Address", done: !!fullAddress },
            { label: "Tax ID / VAT", done: !!profile.taxId },
          ]
          const completed = checks.filter((c) => c.done).length
          const pct = Math.round((completed / checks.length) * 100)
          return (
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <div className="portal-glow relative overflow-hidden rounded-2xl bg-ink p-6 text-white sm:p-8">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-2xl font-semibold text-white ring-4 ring-white/10">
                    {profile.name?.charAt(0).toUpperCase() || "P"}
                  </div>
                  <div className="min-w-0">
                    <h1 className="truncate text-[26px] font-semibold tracking-[-0.03em]">{profile.name}</h1>
                    <p className="truncate text-sm text-white/60">{profile.email}</p>
                  </div>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="rounded-full bg-white/[0.08] px-3 py-1.5 font-mono text-[12px] text-white/80 ring-1 ring-inset ring-white/10">ID {affiliateId}</span>
                  <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[12px] font-semibold capitalize text-emerald-200 ring-1 ring-inset ring-emerald-400/30">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {profile.status}
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] text-white/70 ring-1 ring-inset ring-white/10">
                    <Calendar className="h-3.5 w-3.5" />
                    Member since {new Date(profile.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short" })}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-oz-surface p-6 ring-1 ring-ink/[0.06]">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-muted-foreground">Profile completeness</p>
                  <span className="text-[15px] font-semibold text-ink">{pct}%</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-canvas">
                  <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600" style={{ width: `${Math.max(pct, 4)}%` }} />
                </div>
                <ul className="mt-4 space-y-2">
                  {checks.map((c) => (
                    <li key={c.label} className="flex items-center gap-2 text-[13px]">
                      <span className={`flex h-5 w-5 items-center justify-center rounded-full ${c.done ? "bg-oz-good-soft text-oz-good" : "bg-canvas text-muted-foreground"}`}>
                        {c.done ? "✓" : "•"}
                      </span>
                      <span className={c.done ? "text-ink" : "text-muted-foreground"}>{c.label}</span>
                    </li>
                  ))}
                </ul>
                {pct < 100 && <p className="mt-4 text-[12px] text-muted-foreground">Complete your profile below so payouts aren&apos;t delayed.</p>}
              </div>
            </div>
          )
        })()}

        {/* Details */}
        <div className="rounded-2xl bg-oz-surface p-6 ring-1 ring-ink/[0.06] sm:p-8">
          <p className="text-[15px] font-semibold text-ink">Account details</p>
          <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {details.map((d) => (
              <div key={d.label} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-ink">
                  <d.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[12px] text-muted-foreground">{d.label}</dt>
                  <dd className="truncate text-[14px] font-medium text-ink">{d.value || "—"}</dd>
                </div>
              </div>
            ))}
            <div className="flex items-start gap-3 sm:col-span-2 lg:col-span-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-ink">
                <MapPin className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-[12px] text-muted-foreground">Address</dt>
                <dd className="whitespace-pre-line text-[14px] font-medium text-ink">{fullAddress || "—"}</dd>
              </div>
            </div>
          </dl>
        </div>

        <Link href="/publisher/postbacks" className="pressable group flex items-center gap-3 rounded-2xl bg-oz-surface p-4 ring-1 ring-oz-ink/[0.06] shadow-[0_14px_34px_-30px_rgba(28,20,66,0.35)] hover:ring-oz-brand/30 sm:p-5"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-ink"><Webhook className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">Postback settings</span><span className="block text-[13px] text-oz-muted">Set your URL, send a test and see every delivery.</span></span><ArrowUpRight className="h-5 w-5 shrink-0 text-oz-ink/30 transition-colors group-hover:text-oz-brand-ink" /></Link>

        {/* Edit form */}
        <Card>
          <CardHeader>
            <CardTitle>Edit profile</CardTitle>
            <CardDescription>Update your details. Email is managed through your account and can&apos;t be changed here.</CardDescription>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
    </div>
  )
}
