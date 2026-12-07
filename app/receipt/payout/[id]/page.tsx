import { notFound, redirect } from "next/navigation"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { getRequestRole, getRequestSession } from "@/lib/session"
import { ensureOpsSchema } from "@/lib/ops/schema"
import { maskDetails, METHOD_INFO, normalizeMethod, parseDetails } from "@/lib/payouts/config"
import { PrintButton } from "@/components/shared/print-button"

export const dynamic = "force-dynamic"
export const metadata = { title: "Payout receipt | OfferZoro" }

const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** A printable receipt for a paid payout (its publisher or an admin). */
export default async function PayoutReceipt({ params }: { params: Promise<{ id: string }> }) {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  await ensureOpsSchema()
  const role = await getRequestRole()
  const res = await db.execute(sql`
    select p."id", p."amount", p."fee", p."method", p."payoutDetails", p."reference", p."transactionId", p."processedAt", p."createdAt", p."status",
      a."name", a."email", a."visibleAffId", a."userId", a."company"
    from "payout" p join "affiliate" a on a."id" = p."affiliateId" where p."id" = ${Number(id)} limit 1
  `)
  const p = ((res as { rows?: Record<string, unknown>[] }).rows ?? [])[0]
  if (!p || p.status !== "completed") notFound()
  if (role !== "admin" && p.userId !== session.user.id) notFound()
  const method = normalizeMethod(p.method as string)
  const raw = typeof p.payoutDetails === "string" ? p.payoutDetails : p.payoutDetails ? JSON.stringify(p.payoutDetails) : null
  const amount = Number(p.amount)
  const fee = Number(p.fee ?? 0)
  const paid = new Date(String(p.processedAt ?? p.createdAt))

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 py-10 text-[#0F1222] print:bg-white print:p-0">
      <div className="mx-auto max-w-[640px] rounded-3xl border border-[#E6E8EF] bg-white p-8 shadow-[0_20px_50px_-30px_rgba(15,18,34,0.35)] print:border-0 print:shadow-none sm:p-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[22px] font-bold tracking-[-0.05em]">offerzoro</p>
            <p className="mt-1 text-[13px] text-[#5F6479]">offerzoro.com</p>
          </div>
          <div className="text-right">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#8A8FA3]">Payout receipt</p>
            <p className="mt-1 font-mono text-[14px]">OZ-{String(p.id).padStart(6, "0")}</p>
          </div>
        </div>
        <div className="mt-8 rounded-2xl bg-[#F7F5FF] p-6">
          <p className="text-[13px] text-[#5F6479]">Amount paid</p>
          <p className="mt-1 text-[40px] font-semibold tracking-[-0.03em] tabular-nums">{money(Math.max(0, amount - fee))}</p>
          <p className="mt-1 text-[13px] text-[#5F6479]">Paid on {paid.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
        </div>
        <dl className="mt-6 divide-y divide-[#EEF0F4] text-[14px]">
          {[
            ["Paid to", `${p.name}${p.company ? ` (${p.company})` : ""}`],
            ["Email", String(p.email)],
            ["Publisher ID", String(p.visibleAffId ?? "—")],
            ["Method", method ? `${METHOD_INFO[method].label} · ${maskDetails(method, parseDetails(method, raw))}` : String(p.method)],
            ["Payout amount", money(amount)],
            ["Fee", fee > 0 ? `− ${money(fee)}` : "None"],
            ["Reference", String(p.reference ?? p.transactionId ?? "—")],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6 py-2.5">
              <dt className="text-[#5F6479]">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-[12px] leading-relaxed text-[#8A8FA3]">
          This receipt confirms OfferZoro sent the payout above. Amounts are in US dollars. Keep it for your records.
        </p>
        <div className="mt-6 print:hidden">
          <PrintButton />
        </div>
      </div>
    </main>
  )
}
