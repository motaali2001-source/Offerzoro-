import Link from "next/link"
import { CheckCircle } from "lucide-react"
import { getAllConversions, searchAdminConversions, type ConversionSearchFilters } from "@/app/actions/admin"
import { getReversals } from "@/app/actions/reversals"
import { ConversionApprovalTable } from "@/components/admin/conversion-approval-table"
import { ReversalsPanel } from "@/components/admin/reversals-panel"
import { PageHeader } from "@/components/layout/page-header"
import { cn } from "@/lib/utils"

export default async function ConversionsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string; tab?: string; publisher?: string; offer?: string; status?: string; country?: string; network?: string; from?: string; to?: string; sub?: string }>
}) {
  const { open, tab, publisher, offer, status, country, network, from, to, sub } = await searchParams
  const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
  const extra: ConversionSearchFilters = {
    ...(country && /^[a-zA-Z]{2}$/.test(country) ? { country: country.toUpperCase() } : {}),
    ...(network && /^[a-z]{2,20}$/.test(network) ? { network } : {}),
    ...(day(from) ? { startDate: day(from) } : {}),
    ...(day(to) ? { endDate: day(to) } : {}),
    ...(sub && sub.length <= 120 ? { subId: sub } : {}),
  }
  const reversedTab = tab === "reversed"
  // Opened from a publisher, an offer or Overview: start with that list.
  const preset: ConversionSearchFilters | null =
    (publisher && /^\d+$/.test(publisher)) || (offer && /^\d+$/.test(offer)) || (status && ["pending", "approved", "rejected", "chargeback"].includes(status)) || Object.keys(extra).length
      ? {
          ...extra,
          ...(publisher && /^\d+$/.test(publisher) ? { affiliateId: publisher } : {}),
          ...(offer && /^\d+$/.test(offer) ? { offerId: offer } : {}),
          ...(status && ["pending", "approved", "rejected", "chargeback"].includes(status) ? { status } : {}),
        }
      : null
  const [conversions, reversals] = await Promise.all([
    reversedTab ? Promise.resolve([]) : preset ? searchAdminConversions(preset) : getAllConversions(100),
    getReversals(),
  ])
  const openId = open && /^\d+$/.test(open) ? Number(open) : null
  const pending = conversions.filter((c) => c.status === "pending").length

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Conversions"
        icon={CheckCircle}
        title={reversedTab ? "Reversed conversions" : pending ? `${pending} conversion${pending === 1 ? "" : "s"} to review` : "Conversions"}
        description={
          reversedTab
            ? "Conversions AdBreak took back, and the money taken back from publishers."
            : "Approve or reject what networks report, search any conversion, or reverse one yourself. Approved money becomes available for the publisher to withdraw."
        }
      />
      <div className="flex w-fit rounded-lg border border-[#E4E7EE] bg-white p-0.5" role="tablist" aria-label="Conversions">
        {[
          { href: "/dashboard/conversions", label: "Review & search", active: !reversedTab },
          {
            href: "/dashboard/conversions?tab=reversed",
            label: `Reversed${reversals.rows.length ? ` (${reversals.rows.length})` : ""}`,
            active: reversedTab,
            alert: reversals.held.count > 0,
          },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            role="tab"
            aria-selected={t.active}
            className={cn("inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[13px] font-medium", t.active ? "bg-[#0F1222] text-white" : "text-[#5F6479] hover:text-[#0F1222]")}
          >
            {t.label}
            {t.alert && <span className="h-1.5 w-1.5 rounded-full bg-[#E5484D]" aria-label="needs attention" />}
          </Link>
        ))}
      </div>
      {reversedTab ? <ReversalsPanel initial={reversals} /> : <ConversionApprovalTable conversions={conversions} initialOpenId={openId} initialFilters={preset} />}
    </div>
  )
}
