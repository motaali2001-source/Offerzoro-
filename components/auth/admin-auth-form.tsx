'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthShell } from '@/components/auth/auth-shell'
import { Shield } from 'lucide-react'

export function AdminAuthForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const { error: signInError } = await authClient.signIn.email({ email, password })

    if (signInError) {
      setError(signInError.message ?? 'Invalid credentials')
      setLoading(false)
      return
    }

    const response = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode }),
    })

    const result = await response.json()

    if (!response.ok) {
      await authClient.signOut()
      setError(result.error || 'Access denied')
      setLoading(false)
      return
    }

    setLoading(false)
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <AuthShell variant="admin">
      <div className="w-full max-w-sm">
        {/* Admin Badge */}
        <div className="mb-6 flex justify-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200">
            <Shield className="h-3 w-3" />
            Admin Access
          </div>
        </div>

        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink">
            Admin sign in
          </h1>
          <p className="mt-2 text-sm text-[#6B6A80]">
            Secure access for platform administrators
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm text-[#0B0A1F]/80">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="admin@company.com"
              className="h-12 rounded-xl border-[#E4E2EE] bg-[#F7F6FC] px-4 text-[15px] focus:border-brand-500 focus:ring-brand-500"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm text-[#0B0A1F]/80">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="current-password"
              placeholder="Enter password"
              className="h-12 rounded-xl border-[#E4E2EE] bg-[#F7F6FC] px-4 text-[15px] focus:border-brand-500 focus:ring-brand-500"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="inviteCode" className="text-sm text-[#0B0A1F]/80">Invite code (new admins only)</Label>
            <Input
              id="inviteCode"
              type="password"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Leave empty if you are already an admin"
              autoComplete="off"
              className="h-12 rounded-xl border-[#E4E2EE] bg-[#F7F6FC] px-4 text-[15px] focus:border-brand-500 focus:ring-brand-500"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="h-12 w-full rounded-full border-0 bg-[#6C5CFF] text-[15px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(108,92,255,0.9)] hover:bg-[#7B6CFF]">
            {loading ? 'Verifying...' : 'Sign in'}
          </Button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-sm text-[#6B6A80]">
          Are you a publisher?{' '}
          <Link
            href="/sign-in"
            className="font-medium text-brand-600 underline-offset-4 hover:underline"
          >
            Publisher sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
