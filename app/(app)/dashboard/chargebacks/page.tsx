import { redirect } from "next/navigation"

// Reversals have their own page now: reports, bulk reversal, rules and history.
export default function ChargebacksPage() {
  redirect("/dashboard/reversals")
}
