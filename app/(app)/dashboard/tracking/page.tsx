import { redirect } from "next/navigation"

// Clicks and conversions are covered by Reports.
export default function TrackingPage() {
  redirect("/dashboard/statistics")
}
