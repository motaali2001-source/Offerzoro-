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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F4FF] p-4 font-sans text-[#1C1442]">
      <div className="max-w-md rounded-[28px] border-2 border-[#EEE9FD] bg-white p-8 text-center shadow-[0_5px_0_#EEE9FD]">
        <h1 className="font-display text-[26px] font-semibold">Missing user ID</h1>
        <p className="mb-6 mt-2 text-[14.5px] font-semibold text-[#6B6589]">
          Please provide a user_id parameter or use the correct URL format:
        </p>
        <code className="inline-block rounded-xl bg-[#1C1442] px-4 py-2.5 text-[13px] text-white shadow-[0_3px_0_#0B0726]">
          /offerwall/[API_KEY]/[USER_ID]
        </code>
      </div>
    </div>
  )
}
