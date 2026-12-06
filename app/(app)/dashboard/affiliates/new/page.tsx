import { redirect } from "next/navigation"

// Publishers join through the sign-up page; copy the link from Publishers.
export default function NewPublisherPage() {
  redirect("/dashboard/affiliates")
}
