import { redirect } from "next/navigation"
import { getRequestSession } from '@/lib/session'
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { PaymentGateway } from "@/components/publisher/payment-gateway"
import { loadPaymentSummary } from "@/lib/publisher-payments"

export const metadata = {
  title: "Payments | OfferZoro Publisher",
  description: "Your balance, payout method and payout history",
}

export default async function PaymentGatewayPage() {
  const session = await getRequestSession()
  if (!session?.user) redirect("/sign-in")

  // Rendered on the server, so the page opens with real numbers (no spinner).
  const initial = await loadPaymentSummary(session.user.id).catch(() => undefined)

  return (
    <div className="portal-enter">
      <PaymentGateway initial={initial} />
    </div>
  )
}
