import { redirect } from "next/navigation"

// Reversals are taken back automatically now and listed under Conversions.
export default function ChargebacksPage() {
  redirect("/dashboard/conversions?tab=reversed")
}
