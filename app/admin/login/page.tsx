import { redirect } from 'next/navigation'
import { getRequestSession } from '@/lib/session'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getUserRole } from '@/lib/auth-utils'
import { AdminAuthForm } from '@/components/auth/admin-auth-form'

export default async function AdminLoginPage() {
  const session = await getRequestSession()
  
  if (session?.user) {
    const role = await getUserRole()
    if (role === 'admin') {
      redirect('/dashboard')
    } else {
      redirect('/publisher')
    }
  }
  
  return <AdminAuthForm />
}
