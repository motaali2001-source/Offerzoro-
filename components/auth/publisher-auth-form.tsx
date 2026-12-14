'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { AuthShell } from '@/components/auth/auth-shell'
import { GoogleButton } from '@/components/auth/google-button'
import { ShieldAlert, ArrowLeft, MailCheck } from 'lucide-react'

type Step = 'credentials' | 'verify-email' | 'login-otp' | 'forgot-email' | 'reset-otp'


/** Plain-words messages for the auth errors people actually hit. */
function authMessage(err: { code?: string; message?: string } | null | undefined, fallback: string): string {
  const code = (err?.code || '').toUpperCase()
  if (code === 'INVALID_OTP') return "That code isn't right. Check the latest email from us, or send a new code."
  if (code === 'OTP_EXPIRED') return 'That code has expired. Send a new code and try again.'
  if (code === 'TOO_MANY_ATTEMPTS') return 'Too many wrong codes. Send a new code and try again.'
  return err?.message || fallback
}

export function PublisherAuthForm({
  mode,
  emailCodes = true,
  googleClientId = null,
}: {
  mode: 'sign-in' | 'sign-up'
  /** False until SMTP is set up: then email + password alone signs people in. */
  emailCodes?: boolean
  /** Set when GOOGLE_CLIENT_ID is configured: shows "Continue with Google". */
  googleClientId?: string | null
}) {
  const [step, setStep] = useState<Step>('credentials')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [proxyBlocked, setProxyBlocked] = useState(false)
  const [checkingProxy, setCheckingProxy] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const [googleNoAccount, setGoogleNoAccount] = useState(false)

  const isSignUp = mode === 'sign-up'

  useEffect(() => {
    if (isSignUp) checkProxy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignUp])

  // Resend cooldown timer
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const checkProxy = async () => {
    setCheckingProxy(true)
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 3000)
      const response = await fetch('/api/check-proxy', { signal: controller.signal })
      clearTimeout(timeoutId)
      const data = await response.json()
      if (data.isProxy) {
        setProxyBlocked(true)
        setError('VPN or proxy detected. Please disable it to create an account.')
      }
    } catch {
      // Fail open
    } finally {
      setCheckingProxy(false)
    }
  }

  const checkProxyOnSubmit = async () => {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 2000)
      const proxyRes = await fetch('/api/check-proxy', { signal: controller.signal })
      clearTimeout(timeoutId)
      const proxyData = await proxyRes.json()
      if (proxyData.isProxy) {
        setProxyBlocked(true)
        return false
      }
    } catch {
      // Fail open
    }
    return true
  }

  // ---- SIGN UP: create account, then send verification OTP ----
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const ok = await checkProxyOnSubmit()
    if (!ok) {
      setError('VPN or proxy detected. Please disable it to create an account.')
      setLoading(false)
      return
    }

    try {
      const result = await authClient.signUp.email({ email, password, name })
      if (result.error) {
        setError(authMessage(result.error, 'Something went wrong'))
        setLoading(false)
        return
      }
      if (!emailCodes) {
        // No email set up yet: the account is created and signed in at once.
        window.location.href = '/publisher'
        return
      }
      // Account created (not signed in due to requireEmailVerification). Send OTP.
      const otpResult = await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
      if (otpResult.error) {
        setError(authMessage(otpResult.error, 'We could not send the verification email. Please try again.'))
        setLoading(false)
        return
      }
      setStep('verify-email')
      setResendIn(45)
      setInfo(`We sent a 6-digit code to ${email}.`)
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ---- SIGN IN: verify password first (no session), then send login OTP ----
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!emailCodes) {
      // No email set up yet: plain email + password sign-in.
      try {
        const result = await authClient.signIn.email({ email, password })
        if (result.error) {
          setError(authMessage(result.error, 'Invalid email or password'))
          setLoading(false)
          return
        }
        // The publisher area sends admins on to the admin dashboard.
        window.location.href = '/publisher'
      } catch {
        setError('An unexpected error occurred. Please try again.')
        setLoading(false)
      }
      return
    }

    try {
      const res = await fetch('/api/auth-verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()

      if (!data.valid) {
        setError(data.error ?? 'Invalid email or password')
        setLoading(false)
        return
      }

      if (data.requiresVerification) {
        // Account exists but email never verified - verify first
      const otpResult = await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
      if (otpResult.error) {
        setError(authMessage(otpResult.error, 'We could not send the verification email. Please try again.'))
        setLoading(false)
        return
      }
      setStep('verify-email')
        setResendIn(45)
        setInfo(`Please verify your email. We sent a code to ${email}.`)
        setLoading(false)
        return
      }

      // Password correct - send the 2FA login OTP
      const otpResult = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' })
      if (otpResult.error) {
        setError(
          `We couldn't email your login code. Please try again in a minute${googleClientId ? ', or continue with Google' : ''}.`,
        )
        setLoading(false)
        return
      }
      setStep('login-otp')
      setResendIn(45)
      setInfo(`We sent a login code to ${email}.`)
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ---- Verify email OTP (sign-up / unverified login) ----
  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await authClient.emailOtp.verifyEmail({ email, otp })
      if (result.error) {
        setError(authMessage(result.error, 'Invalid or expired code'))
        setLoading(false)
        return
      }
      // Email verified + session created by Better Auth
      window.location.href = '/publisher'
    } catch {
      setError('An unexpected error occurred. Please try again.')
      setLoading(false)
    }
  }

  // ---- Complete 2FA login via OTP ----
  const handleLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await authClient.signIn.emailOtp({ email, otp })
      if (result.error) {
        setError(authMessage(result.error, 'Invalid or expired code'))
        setLoading(false)
        return
      }
      window.location.href = '/publisher'
    } catch {
      setError('An unexpected error occurred. Please try again.')
      setLoading(false)
    }
  }

  // ---- Forgot password: send reset OTP ----
  const handleForgotSend = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await authClient.forgetPassword.emailOtp({ email })
      if (result.error) {
        setError(authMessage(result.error, 'Could not send reset code'))
        setLoading(false)
        return
      }
      setStep('reset-otp')
      setResendIn(45)
      setInfo(`We sent a password reset code to ${email}.`)
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ---- Reset password with OTP ----
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await authClient.emailOtp.resetPassword({ email, otp, password: newPassword })
      if (result.error) {
        setError(authMessage(result.error, 'Invalid or expired code'))
        setLoading(false)
        return
      }
      setInfo('Password reset successfully. You can now sign in.')
      setStep('credentials')
      setOtp('')
      setNewPassword('')
      setPassword('')
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const resendCode = async (type: 'email-verification' | 'sign-in' | 'forget-password') => {
    if (resendIn > 0) return
    setError(null)
    try {
      await authClient.emailOtp.sendVerificationOtp({ email, type })
      setResendIn(45)
      setInfo('A new code has been sent.')
    } catch {
      setError('Could not resend the code. Try again shortly.')
    }
  }

  const backToCredentials = () => {
    setStep('credentials')
    setOtp('')
    setError(null)
    setInfo(null)
  }

  // ---- Proxy blocked screen ----
  if (proxyBlocked && isSignUp) {
    return (
      <AuthShell>
        <div className="w-full max-w-sm text-center">
          <div className="mb-6 flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-oz-bad-soft text-oz-bad">
              <ShieldAlert className="h-8 w-8" />
            </div>
          </div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[#E11D48]">Access Blocked</h1>
          <p className="mt-4 text-sm text-oz-muted">
            We&apos;ve detected that you&apos;re using a VPN, proxy, or similar service.
            To protect our platform from fraud, we don&apos;t allow sign-ups from these connections.
          </p>
          <p className="mt-4 text-sm text-oz-muted">
            Please disable your VPN/proxy and refresh the page to continue.
          </p>
          <Button
            onClick={() => {
              setProxyBlocked(false)
              setError(null)
              checkProxy()
            }}
            className="mt-6"
          >
            Try Again
          </Button>
          <p className="mt-6 text-center text-[14px] font-semibold text-oz-muted">
            Already have an account?{' '}
            <Link href="/sign-in" className="font-semibold text-oz-brand-ink underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </AuthShell>
    )
  }

  // The brand is shown by <AuthShell>; keep a placeholder so the screens stay unchanged.
  const Logo = null

  const Messages = (
    <>
      {info && (
        <div className="rounded-2xl border border-oz-line bg-oz-brand-soft p-3 text-center text-[13.5px] font-bold text-oz-brand-ink">
          {info}
        </div>
      )}
      {error && (
        <p className="rounded-lg border border-oz-bad-line bg-oz-bad-soft px-3 py-2.5 text-[13.5px] text-oz-bad" role="alert">{error}</p>
      )}
    </>
  )

  const OtpField = (
    <div className="flex flex-col items-center gap-2">
      <InputOTP maxLength={6} value={otp} onChange={setOtp} containerClassName="justify-center">
        <InputOTPGroup className="gap-2">
          <InputOTPSlot index={0} className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl" />
          <InputOTPSlot index={1} className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl" />
          <InputOTPSlot index={2} className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl" />
          <InputOTPSlot index={3} className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl" />
          <InputOTPSlot index={4} className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl" />
          <InputOTPSlot index={5} className="h-14 w-12 rounded-2xl border border-oz-field bg-oz-surface font-display text-[22px] font-semibold first:rounded-l-2xl first:border-l last:rounded-r-2xl" />
        </InputOTPGroup>
      </InputOTP>
    </div>
  )

  // ---- OTP / multi-step screens ----
  if (step === 'verify-email' || step === 'login-otp' || step === 'reset-otp') {
    const isReset = step === 'reset-otp'
    const resendType =
      step === 'verify-email' ? 'email-verification' : step === 'login-otp' ? 'sign-in' : 'forget-password'
    const onSubmit =
      step === 'verify-email' ? handleVerifyEmail : step === 'login-otp' ? handleLoginOtp : handleReset

    return (
      <AuthShell>
        <div className="w-full max-w-sm">
          {Logo}
          <div className="mb-6 text-center">
            <div className="mb-4 flex justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-oz-brand-soft text-oz-brand-text">
                <MailCheck className="h-8 w-8" />
              </div>
            </div>
            <h1 className="text-[30px] font-semibold leading-[1.1] text-oz-ink">
              {isReset ? 'Reset your password' : step === 'login-otp' ? 'Verify it\u2019s you' : 'Verify your email'}
            </h1>
            <p className="mt-2 text-[14.5px] font-semibold text-oz-muted">
              {isReset
                ? 'Enter the code we sent and your new password.'
                : 'Enter the 6-digit code we emailed you to continue.'}
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {Messages}
            {OtpField}

            {isReset && (
              <div className="space-y-2">
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                  className="h-12 px-4 text-[15px]"
                />
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || otp.length !== 6 || (isReset && newPassword.length < 8)}
              size="lg" className="w-full"
            >
              {loading ? 'Please wait...' : isReset ? 'Reset password' : 'Verify'}
            </Button>
          </form>

          <div className="mt-4 text-center text-sm text-oz-muted">
            Didn&apos;t get a code?{' '}
            <button
              type="button"
              onClick={() => resendCode(resendType)}
              disabled={resendIn > 0}
              className="font-semibold text-oz-brand-ink underline-offset-4 hover:underline disabled:text-oz-ink/40 disabled:no-underline"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
            </button>
          </div>

          {isSignUp && step === 'verify-email' && (
            <p className="mt-5 text-center text-[13.5px] font-semibold text-oz-muted">
              No code? If this email already has an account, we sent a sign-in note instead.{' '}
              <Link href="/sign-in" className="text-oz-brand-ink underline-offset-4 hover:underline">
                Sign in
              </Link>
            </p>
          )}

          <button
            type="button"
            onClick={backToCredentials}
            className="mt-6 flex w-full items-center justify-center gap-1 text-[14px] font-bold text-oz-muted hover:text-oz-brand-ink"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      </AuthShell>
    )
  }

  // ---- Forgot password email entry ----
  if (step === 'forgot-email') {
    return (
      <AuthShell>
        <div className="w-full max-w-sm">
          {Logo}
          <div className="mb-8 text-center">
            <h1 className="text-[30px] font-semibold leading-[1.1] text-oz-ink">Forgot password</h1>
            <p className="mt-2 text-[14.5px] font-semibold text-oz-muted">
              Enter your email and we&apos;ll send you a reset code.
            </p>
          </div>
          <form onSubmit={handleForgotSend} className="space-y-4">
            {Messages}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="h-12 px-4 text-[15px]"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              size="lg" className="w-full"
            >
              {loading ? 'Please wait...' : 'Send reset code'}
            </Button>
          </form>
          <button
            type="button"
            onClick={backToCredentials}
            className="mt-6 flex w-full items-center justify-center gap-1 text-[14px] font-bold text-oz-muted hover:text-oz-brand-ink"
          >
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </button>
        </div>
      </AuthShell>
    )
  }

  // ---- Credentials (default) ----
  return (
    <AuthShell>
      <div className="w-full max-w-sm">
        {Logo}
        <div className="mb-8 text-center">
          <h1 className="text-[30px] font-semibold leading-[1.1] text-oz-ink">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-[14.5px] font-semibold text-oz-muted">
            {isSignUp ? 'Start earning commissions as a publisher' : 'Sign in to your publisher account'}
          </p>
        </div>

        {googleClientId && (
          <GoogleButton
            clientId={googleClientId}
            allowSignUp={isSignUp}
            disabled={isSignUp && (checkingProxy || proxyBlocked)}
            onError={(message, kind) => {
              setInfo(null)
              setError(message)
              setGoogleNoAccount(kind === 'no-account')
            }}
            footer={
              googleNoAccount ? (
                <p className="text-center text-[13.5px] text-oz-muted">
                  <Link href="/sign-up" className="font-semibold text-oz-brand-ink underline-offset-4 hover:underline">
                    Create your account
                  </Link>{' '}
                  with that Google account in a few seconds.
                </p>
              ) : null
            }
          />
        )}

        <form onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-4">
          {checkingProxy && isSignUp && (
            <div className="rounded-2xl border border-oz-line bg-oz-brand-soft p-3 text-center text-[13.5px] font-bold text-oz-brand-ink">
              Verifying your connection...
            </div>
          )}
          {Messages}
          {isSignUp && (
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
                placeholder="Your name"
                className="h-12 px-4 text-[15px]"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="h-12 px-4 text-[15px]"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {!isSignUp && emailCodes && (
                <button
                  type="button"
                  onClick={() => {
                    setStep('forgot-email')
                    setError(null)
                    setInfo(null)
                  }}
                  className="text-xs font-semibold text-oz-brand-ink underline-offset-4 hover:underline"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              placeholder="Min. 8 characters"
              className="h-12 px-4 text-[15px]"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            size="lg" className="w-full"
          >
            {loading ? 'Please wait...' : isSignUp ? 'Create account' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-[14px] font-semibold text-oz-muted">
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <Link
            href={isSignUp ? '/sign-in' : '/sign-up'}
            className="font-semibold text-oz-brand-ink underline-offset-4 hover:underline"
          >
            {isSignUp ? 'Sign in' : 'Sign up'}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
