import { redirect } from 'next/navigation'
import { getRequestSession } from '@/lib/session'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getUserRole } from '@/lib/auth-utils'
import { PublisherAuthForm } from '@/components/auth/publisher-auth-form'

export default async function SignInPage() {
  const session = await getRequestSession()
  
  if (session?.user) {
    const role = await getUserRole()
    if (role === 'admin') {
      redirect('/dashboard')
    } else {
      redirect('/publisher')
    }
  }
  
  return <PublisherAuthForm mode="sign-in" />
}
