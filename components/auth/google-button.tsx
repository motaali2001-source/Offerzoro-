'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Script from 'next/script'
import { Loader2 } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { cn } from '@/lib/utils'

// "Continue with Google" using Google's own button (Google Identity Services),
// so the button always matches Google's branding rules. Google gives the page
// a signed ID token; Better Auth checks it against GOOGLE_CLIENT_ID and opens
// (or links, or creates) the account.

type GsiResponse = { credential?: string }
type Gsi = {
  initialize: (config: Record<string, unknown>) => void
  renderButton: (el: HTMLElement, options: Record<string, unknown>) => void
  cancel: () => void
}
declare global {
  interface Window {
    google?: { accounts?: { id?: Gsi } }
  }
}

export function GoogleButton({
  clientId,
  allowSignUp,
  disabled,
  onError,
  footer,
}: {
  clientId: string
  /** Create an account when this Google email has none (sign-up page). */
  allowSignUp: boolean
  disabled?: boolean
  onError: (message: string, kind?: 'no-account') => void
  /** Shown under the button, above the "or use your email" divider. */
  footer?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  // Blocked by an extension or offline: leave just the email form.
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  // Keep the latest props for Google's callback, which is registered once.
  const latest = useRef({ allowSignUp, onError })
  latest.current = { allowSignUp, onError }

  useEffect(() => {
    if (window.google?.accounts?.id) setLoaded(true)
  }, [])

  useEffect(() => {
    const gsi = window.google?.accounts?.id
    const el = box.current
    if (!loaded || !gsi || !el) return

    gsi.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      auto_select: false,
      itp_support: true,
      context: allowSignUp ? 'signup' : 'signin',
      callback: async (response: GsiResponse) => {
        if (!response.credential) {
          latest.current.onError('Google sign-in was cancelled. Please try again.')
          return
        }
        setBusy(true)
        try {
          const result = await authClient.signIn.social({
            provider: 'google',
            idToken: { token: response.credential },
            requestSignUp: latest.current.allowSignUp,
          })
          if (result.error) {
            setBusy(false)
            if (/signup disabled/i.test(result.error.message ?? '')) {
              latest.current.onError('There is no OfferZoro account for this Google email yet.', 'no-account')
            } else {
              latest.current.onError("Google sign-in didn't work. Please try again.")
            }
            return
          }
          // The publisher area sends admins on to the admin dashboard.
          window.location.href = '/publisher'
        } catch {
          setBusy(false)
          latest.current.onError("Google sign-in didn't work. Please try again.")
        }
      },
    })

    const width = Math.round(Math.min(400, Math.max(220, el.getBoundingClientRect().width)))
    el.innerHTML = ''
    gsi.renderButton(el, {
      type: 'standard',
      theme: 'filled_black',
      size: 'large',
      shape: 'pill',
      text: allowSignUp ? 'signup_with' : 'continue_with',
      logo_alignment: 'left',
      width,
      locale: 'en',
    })
  }, [loaded, clientId, allowSignUp])

  if (failed) return null

  return (
    <div className="mb-5 space-y-5" data-google-signin>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
      <div className="relative">
        <div
          ref={box}
          aria-busy={busy}
          className={cn('flex min-h-[44px] w-full justify-center [color-scheme:normal]', (busy || disabled) && 'pointer-events-none opacity-50')}
        />
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center" aria-live="polite">
            <Loader2 className="h-5 w-5 animate-spin text-white" />
            <span className="sr-only">Signing you in with Google</span>
          </span>
        )}
      </div>
      {footer}
      <div className="flex items-center gap-3 text-[12.5px] font-medium text-oz-faint" aria-hidden="true">
        <span className="h-px flex-1 bg-oz-line" />
        or use your email
        <span className="h-px flex-1 bg-oz-line" />
      </div>
    </div>
  )
}
