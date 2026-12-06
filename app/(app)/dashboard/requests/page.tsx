import { redirect } from "next/navigation"

// Publisher applications now live on the Publishers page (Pending tab).
export default function RequestsPage() {
  redirect("/dashboard/affiliates?status=pending")
}
