import { redirect } from "next/navigation"

/**
 * Payouts now live in the wallet. Keep the old URL working for bookmarks
 * and links in previously sent emails.
 */
export default function PublisherPayoutsPage() {
  redirect("/publisher/payments")
}
