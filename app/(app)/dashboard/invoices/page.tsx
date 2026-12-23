import Link from "next/link"
import { FileText, MailCheck, Search } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { EmptyState, HeroStat, HeroStats, Panel } from "@/components/shared/ui-kit"
import { ExportInvoices, GenerateInvoices, InvoiceActions } from "@/components/admin/invoices-console"
import { listInvoices, periodLabel } from "@/lib/invoices/core"
import { can, requireArea } from "@/lib/ops/access"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata = { title: "Invoices | OfferZoro Admin" }

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—")

const STATUS: Record<string, { label: string; tone: string }> = {
  issued: { label: "Open", tone: "bg-[#FFC857]/[0.12] text-[#FFC857]" },
  paid: { label: "Paid", tone: "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" },
  void: { label: "Cancelled", tone: "bg-white/[0.04] text-[#A3A1B5]" },
}

const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; month?: string; q?: string; offer?: string; publisher?: string; new?: string }>
}) {
  const me = await requireArea("payouts")
  const sp = await searchParams
  const offerId = sp.offer && /^\d+$/.test(sp.offer) ? Number(sp.offer) : null
  const affiliateId = sp.publisher && /^\d+$/.test(sp.publisher) ? Number(sp.publisher) : null
  const data = await listInvoices({ status: sp.status, month: sp.month, q: sp.q, offerId, affiliateId })
  const canManage = can(me.team, "payouts.manage")
  const t = data.totals
  const keep = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const all = { status: sp.status, month: sp.month, q: sp.q, offer: sp.offer, publisher: sp.publisher, ...patch }
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v)
    const s = p.toString()
    return `/dashboard/invoices${s ? `?${s}` : ""}`
  }
  const filtered = Boolean(sp.month || sp.q || offerId || affiliateId)

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Money"
        icon={FileText}
        title="Invoices"
        description="Monthly or per-offer statements of what each publisher earned. Publishers are told in their panel and by email, and invoices are marked paid when the payout that covers them is paid."
        actions={<GenerateInvoices canManage={canManage} presetPublisher={affiliateId} presetOffer={offerId} autoOpen={sp.new === "1" && canManage} />}
      >
        <HeroStats>
          <HeroStat label="Open" value={money(t.issued)} hint={`${t.issuedCount} invoice${t.issuedCount === 1 ? "" : "s"} waiting for a payout`} tone={t.issuedCount ? "warn" : undefined} />
          <HeroStat label="Paid" value={money(t.paid)} hint={`${t.paidCount} invoice${t.paidCount === 1 ? "" : "s"}`} tone="good" />
          <HeroStat label={filtered ? "Matching" : "All invoices"} value={t.count.toLocaleString("en-US")} hint={sp.month ? monthLabel(sp.month) : "Every period"} />
          <HeroStat label="Cancelled" value={t.void.toLocaleString("en-US")} hint="Kept for the record" />
        </HeroStats>
      </PageHeader>

      <Panel
        title={sp.month ? `Invoices for ${monthLabel(sp.month)}` : "All invoices"}
        description={affiliateId || offerId ? `Showing ${affiliateId ? `publisher #${affiliateId}` : ""}${affiliateId && offerId ? " and " : ""}${offerId ? `offer #${offerId}` : ""}. ` : undefined}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-white/[0.1] bg-[#0C0C12] p-0.5" role="tablist" aria-label="Status">
              {[
                ["", "All"],
                ["issued", "Open"],
                ["paid", "Paid"],
                ["void", "Cancelled"],
              ].map(([k, label]) => (
                <Link
                  key={k || "all"}
                  href={keep({ status: k || undefined })}
                  role="tab"
                  aria-selected={(sp.status ?? "") === k}
                  className={cn("rounded-md px-3 py-1.5 text-[13px] font-medium", (sp.status ?? "") === k ? "bg-[#8B6CFF] text-white" : "text-[#A3A1B5] hover:text-[#ECEBF5]")}
                >
                  {label}
                </Link>
              ))}
            </div>
            <ExportInvoices rows={data.rows} />
          </div>
        }
        bodyClassName="px-0 pb-1"
      >
        <form className="flex flex-wrap gap-2 px-5 pb-4" action="/dashboard/invoices">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          {affiliateId && <input type="hidden" name="publisher" value={affiliateId} />}
          <select name="month" defaultValue={sp.month ?? ""} className="h-9 rounded-lg border border-white/[0.1] bg-[#0C0C12] px-2.5 text-[13px]" aria-label="Month">
            <option value="">All months</option>
            {data.months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <input name="offer" defaultValue={sp.offer ?? ""} inputMode="numeric" placeholder="Offer ID" className="h-9 w-24 rounded-lg border border-white/[0.1] bg-[#0C0C12] px-3 text-[13px] outline-none focus:border-[#8B6CFF]" aria-label="Offer ID" />
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#8A889C]" />
            <input name="q" defaultValue={sp.q} placeholder="Publisher, email, invoice number" className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0C0C12] pl-8 pr-3 text-[13px] outline-none focus:border-[#8B6CFF] sm:w-64" />
          </div>
          <button className="h-9 rounded-lg bg-[#8B6CFF] px-3.5 text-[13px] font-medium text-white">Apply</button>
          {filtered && (
            <Link href={keep({ month: undefined, q: undefined, offer: undefined, publisher: undefined })} className="inline-flex h-9 items-center px-2 text-[13px] font-medium text-[#A3A1B5] hover:text-[#ECEBF5]">
              Clear
            </Link>
          )}
        </form>

        {data.rows.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={filtered || sp.status ? "No invoices match" : "No invoices yet"}
            description={filtered || sp.status ? "Try another month, status or search." : "Use Make invoices to create last month's invoices for every publisher in one go."}
          />
        ) : (
          <div className="relative overflow-x-auto border-t border-white/[0.08]">
            <table className="w-full min-w-[860px] text-[13.5px]">
              <thead>
                <tr className="text-left text-[12px] text-[#8A889C]">
                  <th className="px-5 py-2 font-medium">Invoice</th>
                  <th className="px-3 py-2 font-medium">Publisher</th>
                  <th className="px-3 py-2 font-medium">Period</th>
                  <th className="px-3 py-2 text-right font-medium">Conversions</th>
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="w-12 px-5 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {data.rows.map((r) => {
                  const st = STATUS[r.status] ?? STATUS.void
                  return (
                    <tr key={r.id} className="hover:bg-white/[0.025]">
                      <td className="px-5 py-2.5">
                        <Link href={`/invoice/${r.id}`} target="_blank" className="font-mono text-[12.5px] font-semibold text-[#ECEBF5] hover:text-[#B9A9FF]">
                          {r.number}
                        </Link>
                        <span className="flex items-center gap-1 text-[11.5px] text-[#8A889C]">
                          {day(r.createdAt)}
                          {r.createdBy ? ` · ${r.createdBy}` : ""}
                          {r.emailedAt && <MailCheck className="h-3 w-3 text-[#4BE3B0]" aria-label="Emailed" />}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link href={keep({ publisher: String(r.affiliateId) })} className="font-medium text-[#ECEBF5] hover:text-[#B9A9FF]">
                          {r.publisher}
                        </Link>
                        <span className="block text-[11.5px] text-[#8A889C]">
                          #{r.visibleAffId ?? r.affiliateId} · {r.email}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block text-[#ECEBF5]">{periodLabel(r.periodStart, r.periodEnd)}</span>
                        <span className="block text-[11.5px] text-[#8A889C]">{r.offerName ? `#${r.offerId} · ${r.offerName}` : "All offers"}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[#CFCDE0]">
                        {r.conversions.toLocaleString("en-US")}
                        {r.reversedCount > 0 && <span className="block text-[11.5px] text-[#FF8A80]">{r.reversedCount} reversed</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        {money(r.total)}
                        {r.referral > 0 && <span className="block text-[11.5px] font-normal text-[#8A889C]">incl. {money(r.referral)} referrals</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", st.tone)}>{st.label}</span>
                        <span className="mt-0.5 block max-w-[180px] truncate text-[11.5px] text-[#8A889C]" title={r.voidReason ?? r.paidReference ?? ""}>
                          {r.status === "paid" ? `${day(r.paidAt)}${r.payoutId ? ` · payout #${r.payoutId}` : r.paidReference ? ` · ${r.paidReference}` : ""}` : r.status === "void" ? r.voidReason : "Paid with the next payout"}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <InvoiceActions row={r} canManage={canManage} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
