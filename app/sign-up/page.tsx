import { redirect } from 'next/navigation'
import { getRequestSession } from '@/lib/session'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { PublisherAuthForm } from '@/components/auth/publisher-auth-form'
import { emailDeliveryConfigured } from '@/lib/email-config'
import { googleClientId } from '@/lib/google-config'
import { MIDNIGHT_VIEWPORT } from "@/lib/midnight"

export const viewport = MIDNIGHT_VIEWPORT

export default async function SignUpPage() {
  const session = await getRequestSession()
  if (session?.user) redirect('/publisher')
  
  return <PublisherAuthForm mode="sign-up" emailCodes={emailDeliveryConfigured()} googleClientId={googleClientId()} />
}
