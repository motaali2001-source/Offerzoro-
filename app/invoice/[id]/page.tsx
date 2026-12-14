import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { getRequestRole, getRequestSession } from "@/lib/session"
import { getInvoice, periodLabel } from "@/lib/invoices/core"
import { getPayoutSettings } from "@/lib/payouts/store"
import { countryName } from "@/lib/countries"
import { PrintButton } from "@/components/shared/print-button"

export const dynamic = "force-dynamic"
export const metadata = { title: "Invoice | OfferZoro" }

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const longDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })

/** A printable invoice for its publisher or an admin. */
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  const inv = await getInvoice(Number(id))
  if (!inv) notFound()
  const role = await getRequestRole()
  const admin = role === "admin"
  if (!admin && (inv.userId !== session.user.id || inv.status === "void")) notFound()
  const { holdDays } = await getPayoutSettings()
  const period = periodLabel(inv.periodStart, inv.periodEnd)
  const bonus = inv.lines.reduce((t, l) => t + (l.bonus || 0), 0)
  const stamp =
    inv.status === "paid"
      ? { label: "Paid", tone: "bg-[#E7F8F1] text-[#047857] ring-[#047857]/20" }
      : inv.status === "void"
        ? { label: "Cancelled", tone: "bg-[#F2F3F7] text-[#5F6479] ring-[#5F6479]/20" }
        : { label: "Open", tone: "bg-[#FEF5E2] text-[#9A5B00] ring-[#9A5B00]/20" }

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 py-8 text-[#0F1222] print:bg-white print:p-0 sm:py-10">
      <div className="mx-auto max-w-[760px]">
        <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
          <Link href={admin ? "/dashboard/invoices" : "/publisher/payments?tab=invoices"} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#5F6479] hover:text-[#0F1222]">
            <ArrowLeft className="h-4 w-4" /> {admin ? "Invoices" : "Payments"}
          </Link>
          <PrintButton />
        </div>

        <article className="rounded-3xl border border-[#E6E8EF] bg-white p-7 shadow-[0_20px_50px_-30px_rgba(15,18,34,0.35)] print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-[24px] font-bold tracking-[-0.05em]">offerzoro</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#5F6479]">
                OfferZoro publisher network
                <br />
                offerzoro.com
              </p>
            </div>
            <div className="text-right">
              <p className="text-[28px] font-semibold tracking-[-0.03em]">Invoice</p>
              <p className="mt-0.5 font-mono text-[14px] text-[#3D4152]">{inv.number}</p>
              <span className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ${stamp.tone}`}>{stamp.label}</span>
            </div>
          </header>

          <section className="mt-9 grid gap-6 border-t border-[#EEF0F4] pt-6 text-[13.5px] sm:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-[12px] font-medium text-[#8A8FA3]">Payable to</p>
              <p className="mt-1.5 text-[15px] font-semibold">{inv.billTo.company || inv.billTo.name}</p>
              {inv.billTo.company && inv.billTo.company !== inv.billTo.name && <p className="text-[#3D4152]">{inv.billTo.name}</p>}
              {inv.billTo.address.map((l) => (
                <p key={l} className="text-[#3D4152]">
                  {l}
                </p>
              ))}
              {inv.billTo.country && <p className="text-[#3D4152]">{countryName(inv.billTo.country) ?? inv.billTo.country}</p>}
              <p className="text-[#3D4152]">{inv.billTo.email}</p>
              {inv.billTo.taxId && <p className="mt-1 text-[#5F6479]">Tax ID {inv.billTo.taxId}</p>}
            </div>
            <dl className="space-y-1.5">
              {[
                ["Invoice date", longDay(inv.createdAt)],
                ["Period", period],
                ["Offers", inv.offerName ? `#${inv.offerId} · ${inv.offerName}` : "All offers"],
                ["Publisher ID", String(inv.visibleAffId ?? inv.affiliateId)],
                ["Paid by", inv.billTo.method ?? "Your payout method"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-[#5F6479]">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[480px] text-[13.5px]">
              <thead>
                <tr className="border-b border-[#0F1222] text-left text-[12px] text-[#5F6479]">
                  <th className="py-2 pr-3 font-medium">Offer</th>
                  <th className="px-3 py-2 text-right font-medium">Approved conversions</th>
                  {bonus > 0 && <th className="px-3 py-2 text-right font-medium">Level bonus</th>}
                  <th className="py-2 pl-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F4]">
                {inv.lines.map((l) => (
                  <tr key={l.offerId}>
                    <td className="py-2.5 pr-3">
                      <span className="font-medium">{l.offer}</span>
                      <span className="ml-1.5 text-[12px] text-[#8A8FA3]">#{l.offerId}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{l.conversions.toLocaleString("en-US")}</td>
                    {bonus > 0 && <td className="px-3 py-2.5 text-right tabular-nums text-[#5F6479]">{l.bonus > 0 ? money(l.bonus) : "—"}</td>}
                    <td className="py-2.5 pl-3 text-right font-medium tabular-nums">{money(l.amount)}</td>
                  </tr>
                ))}
                {inv.referral > 0 && (
                  <tr>
                    <td className="py-2.5 pr-3 font-medium">Referral earnings</td>
                    <td className="px-3 py-2.5 text-right text-[#8A8FA3]">Your share of invited publishers</td>
                    {bonus > 0 && <td />}
                    <td className="py-2.5 pl-3 text-right font-medium tabular-nums">{money(inv.referral)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex justify-end">
            <dl className="w-full max-w-[300px] space-y-1.5 text-[13.5px]">
              <div className="flex justify-between">
                <dt className="text-[#5F6479]">Conversions</dt>
                <dd className="tabular-nums">{inv.conversions.toLocaleString("en-US")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5F6479]">Offer earnings</dt>
                <dd className="tabular-nums">{money(inv.earnings)}</dd>
              </div>
              {inv.referral > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#5F6479]">Referral earnings</dt>
                  <dd className="tabular-nums">{money(inv.referral)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-[#0F1222] pt-2">
                <dt className="font-semibold">Total (USD)</dt>
                <dd className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums">{money(inv.total)}</dd>
              </div>
            </dl>
          </div>

          <section className="mt-8 space-y-2 rounded-2xl bg-[#F7F5FF] p-5 text-[13px] leading-relaxed text-[#3D4152] print:bg-[#F7F7F7]">
            {inv.status === "paid" ? (
              <p>
                <span className="font-semibold text-[#0F1222]">Paid on {inv.paidAt ? longDay(inv.paidAt) : "—"}</span>
                {inv.payoutId ? ` with payout #${inv.payoutId}` : ""}
                {inv.paidReference ? `, reference ${inv.paidReference}` : ""}.{" "}
                {inv.payoutId && (
                  <Link href={`/receipt/payout/${inv.payoutId}`} className="font-medium text-[#4C2EE6] underline-offset-2 hover:underline print:hidden">
                    View the payout receipt
                  </Link>
                )}
              </p>
            ) : inv.status === "void" ? (
              <p>
                <span className="font-semibold text-[#0F1222]">Cancelled.</span> {inv.voidReason}
              </p>
            ) : (
              <p>
                <span className="font-semibold text-[#0F1222]">Paid automatically.</span> This amount is paid with your regular payout once the earnings are {`${holdDays} days`} old. You don&apos;t need to send anything.
              </p>
            )}
            {inv.reversedCount > 0 && (
              <p>
                {inv.reversedCount} conversion{inv.reversedCount === 1 ? "" : "s"} ({money(inv.reversedAmount)}) from this period were reversed by the advertiser and aren&apos;t included.
              </p>
            )}
            {inv.note && <p className="whitespace-pre-wrap">{inv.note}</p>}
          </section>

          <p className="mt-8 text-[12px] leading-relaxed text-[#8A8FA3]">
            Amounts are in US dollars and count conversions approved for this period when the invoice was made. Questions? Message us from Support in your publisher panel and mention {inv.number}.
          </p>
        </article>
      </div>
    </main>
  )
}
