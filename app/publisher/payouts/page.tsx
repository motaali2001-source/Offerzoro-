import { redirect } from "next/navigation"

/**
 * Publisher payouts has been retired. Keep the old URL safe for bookmarks
 * and links in previously sent emails.
 */
export default function PublisherPayoutsPage() {
  redirect("/publisher")
}
