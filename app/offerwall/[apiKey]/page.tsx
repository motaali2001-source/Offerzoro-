import { redirect } from "next/navigation"

interface PageProps {
  params: Promise<{ apiKey: string }>
  searchParams: Promise<{ user_id?: string }>
}

// Redirect old URL format to new format
// Old: /offerwall/[apiKey]?user_id=xxx
// New: /offerwall/[apiKey]/[userId]
export default async function OfferwallRedirectPage({ params, searchParams }: PageProps) {
  const { apiKey } = await params
  const { user_id } = await searchParams
  
  if (user_id) {
    redirect(`/offerwall/${apiKey}/${user_id}`)
  }
  
  // If no user_id provided, show error
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
      <div className="text-center text-white">
        <h1 className="text-2xl font-bold mb-4">Missing User ID</h1>
        <p className="text-white/60 mb-6">
          Please provide a user_id parameter or use the correct URL format:
        </p>
        <code className="bg-white/10 px-4 py-2 rounded-lg text-sm">
          /offerwall/[API_KEY]/[USER_ID]
        </code>
      </div>
    </div>
  )
}
