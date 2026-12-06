'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { AuthShell } from '@/components/auth/auth-shell'
import { ArrowLeft, MailCheck, Shield } from 'lucide-react'

export function AdminAuthForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // With email set up, an account confirms its email once (6-digit code).
  const [verifying, setVerifying] = useState(false)
  const [otp, setOtp] = useState('')
  const [info, setInfo] = useState<string | null>(null)

  const sendVerificationCode = async () => {
    const sent = await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
    if (sent.error) {
      setError(sent.error.message ?? "We couldn't send the code. Please try again in a minute.")
      return false
    }
    setInfo(`We sent a 6-digit code to ${email}. Enter it to confirm your email.`)
    return true
  }

  const finishAdminSignIn = async () => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)

    const { error: signInError } = await authClient.signIn.email(
      { email, password },
      inviteCode.trim() ? { headers: { 'x-admin-invite': inviteCode.trim() } } : undefined,
    )

    if (signInError) {
      if (signInError.code === 'EMAIL_NOT_VERIFIED') {
        // Password was right; the email just hasn't been confirmed yet.
        if (await sendVerificationCode()) {
          setOtp('')
          setVerifying(true)
        }
        setLoading(false)
        return
      }
      setError(
        signInError.code === 'LOGIN_CODE_REQUIRED'
          ? 'This account is not an admin.'
          : (signInError.message ?? 'Invalid credentials'),
      )
      setLoading(false)
      return
    }

    await finishAdminSignIn()
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const result = await authClient.emailOtp.verifyEmail({ email, otp })
    if (result.error) {
      setError(result.error.message ?? 'Invalid or expired code')
      setLoading(false)
      return
    }
    // Verifying signs the account in; now check it's an admin.
    await finishAdminSignIn()
  }

  if (verifying) {
    return (
      <AuthShell variant="admin">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-oz-brand-soft text-oz-brand-ink">
              <MailCheck className="h-6 w-6" />
            </div>
          </div>
          <h1 className="text-center text-[26px] font-semibold tracking-[-0.03em] text-ink">Confirm your email</h1>
          {info && <p className="mt-2 text-center text-sm text-oz-muted">{info}</p>}
          <form onSubmit={handleVerify} className="mt-6 space-y-4">
            <div className="flex justify-center">
              <InputOTP maxLength={6} value={otp} onChange={setOtp} containerClassName="justify-center" autoFocus>
                <InputOTPGroup className="gap-2">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot
                      key={i}
                      index={i}
                      className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl"
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            {error && (
              <p className="text-center text-sm text-oz-bad" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={loading || otp.length !== 6} className="h-12 w-full rounded-full border-0 bg-oz-ink text-[15px] font-semibold text-oz-on-ink hover:bg-oz-ink-hover">
              {loading ? 'Checking...' : 'Confirm and sign in'}
            </Button>
          </form>
          <div className="mt-5 flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => {
                setVerifying(false)
                setError(null)
                setInfo(null)
              }}
              className="inline-flex items-center gap-1 text-oz-muted hover:text-oz-ink"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="button"
              onClick={async () => {
                setError(null)
                await sendVerificationCode()
              }}
              className="font-medium text-oz-brand-text underline-offset-4 hover:underline"
            >
              Send a new code
            </button>
          </div>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell variant="admin">
      <div className="w-full max-w-sm">
        {/* Admin Badge */}
        <div className="mb-6 flex justify-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-oz-brand-soft px-3 py-1 text-xs font-semibold text-oz-brand-ink ring-1 ring-inset ring-oz-brand-line">
            <Shield className="h-3 w-3" />
            Admin Access
          </div>
        </div>

        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink">
            Admin sign in
          </h1>
          <p className="mt-2 text-sm text-oz-muted">
            Secure access for platform administrators
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm text-oz-ink/80">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="admin@company.com"
              className="h-12 rounded-xl border-oz-field bg-oz-soft px-4 text-[15px] focus:border-brand-500 focus:ring-brand-500"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm text-oz-ink/80">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="current-password"
              placeholder="Enter password"
              className="h-12 rounded-xl border-oz-field bg-oz-soft px-4 text-[15px] focus:border-brand-500 focus:ring-brand-500"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="inviteCode" className="text-sm text-oz-ink/80">Invite code (new admins only)</Label>
            <Input
              id="inviteCode"
              type="password"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Leave empty if you are already an admin"
              autoComplete="off"
              className="h-12 rounded-xl border-oz-field bg-oz-soft px-4 text-[15px] focus:border-brand-500 focus:ring-brand-500"
            />
          </div>

          {error && (
            <p className="text-sm text-oz-bad" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="h-12 w-full rounded-full border-0 bg-oz-ink text-[15px] font-semibold text-oz-on-ink shadow-[0_14px_30px_-14px_rgba(28,20,66,0.85)] hover:bg-oz-ink-hover">
            {loading ? 'Verifying...' : 'Sign in'}
          </Button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-sm text-oz-muted">
          Are you a publisher?{' '}
          <Link
            href="/sign-in"
            className="font-medium text-oz-brand-text underline-offset-4 hover:underline"
          >
            Publisher sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
