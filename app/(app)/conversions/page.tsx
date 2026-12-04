import { redirect } from "next/navigation"

// The old conversions screen now lives in the admin conversion review page.
export default function LegacyConversionsPage() {
  redirect("/dashboard/conversions")
}
