"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2, ShieldCheck, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"
import { acceptInvite, createInvitedAdmin, type InviteView } from "@/app/actions/invite-accept"

const field =
  "h-12 rounded-xl border-oz-field bg-oz-soft px-4 text-[15px] text-oz-ink focus-visible:border-oz-brand focus-visible:ring-[3px] focus-visible:ring-oz-brand/15"

export function InviteAccept({ token, invite }: { token: string; invite: InviteView }) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (invite.state !== "valid") {
    const copy = {
      expired: ["This invite has expired", "Invites last 7 days. Ask the owner who invited you to send a new one."],
      used: ["This invite was already used", "If that was you, sign in at the admin login."],
      missing: ["This invite isn't valid", "The link may be cancelled or mistyped. Ask for a new invite."],
    }[invite.state]
    return (
      <div className="w-full max-w-sm text-center">
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-oz-ink">{copy[0]}</h1>
        <p className="mt-2 text-sm text-oz-muted">{copy[1]}</p>
        <Button asChild className="mt-6 h-12 w-full rounded-full">
          <Link href="/admin/login">Admin sign in</Link>
        </Button>
      </div>
    )
  }

  const signedInAsInvitee = invite.signedInEmail === invite.email
  const signedInAsOther = Boolean(invite.signedInEmail) && !signedInAsInvitee

  const done = () => {
    router.push("/dashboard?welcome=1")
    router.refresh()
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const acceptSignedIn = () =>
    run(async () => {
      const res = await acceptInvite(token)
      if ("error" in res) throw new Error(res.error)
      done()
    })

  const signInAndAccept = (e: React.FormEvent) => {
    e.preventDefault()
    run(async () => {
      const { error: signInError } = await authClient.signIn.email(
        { email: invite.email, password },
        { headers: { "x-team-invite": token } },
      )
      if (signInError) throw new Error(signInError.message || "Wrong password")
      const res = await acceptInvite(token)
      if ("error" in res) throw new Error(res.error)
      done()
    })
  }

  const createAndAccept = (e: React.FormEvent) => {
    e.preventDefault()
    run(async () => {
      const res = await createInvitedAdmin(token, name, password)
      if ("error" in res) throw new Error(res.error)
      const { error: signInError } = await authClient.signIn.email({ email: res.email, password })
      if (signInError) {
        router.push("/admin/login")
        return
      }
      done()
    })
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex justify-center">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-oz-brand-soft px-3 py-1 text-xs font-semibold text-oz-brand-ink ring-1 ring-inset ring-oz-brand-line">
          <ShieldCheck className="h-3.5 w-3.5" /> Admin invite
        </div>
      </div>
      <div className="mb-7 text-center">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-oz-ink">Join the OfferZoro team</h1>
        <p className="mt-2 text-sm text-oz-muted">
          {invite.inviterName ? `${invite.inviterName} invited` : "You're invited"} <b className="font-semibold text-oz-ink">{invite.email}</b> as{" "}
          <b className="font-semibold text-oz-ink">{invite.teamLabel}</b>.
        </p>
        <p className="mt-1.5 text-[13px] text-oz-faint">{invite.teamDescription}</p>
      </div>

      {error && <p className="mb-4 rounded-xl bg-oz-bad-soft px-3.5 py-2.5 text-[13.5px] text-oz-bad">{error}</p>}

      {signedInAsInvitee ? (
        <Button onClick={acceptSignedIn} disabled={busy} className="h-12 w-full rounded-full text-[15px] font-semibold">
          {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Accept and open the admin panel
        </Button>
      ) : signedInAsOther ? (
        <div className="space-y-3 text-center">
          <p className="text-[13.5px] text-oz-muted">
            You're signed in as {invite.signedInEmail}. Sign out, then open this link again and use {invite.email}.
          </p>
          <Button
            variant="outline"
            className="h-11 w-full rounded-full"
            onClick={async () => {
              await authClient.signOut()
              router.refresh()
            }}
          >
            Sign out
          </Button>
        </div>
      ) : invite.hasAccount ? (
        <form onSubmit={signInAndAccept} className="space-y-4">
          <p className="text-[13.5px] text-oz-muted">You already have an account. Enter its password to accept. It becomes an admin account.</p>
          <div className="space-y-2">
            <Label htmlFor="pw" className="text-sm text-oz-ink/80">
              Password
            </Label>
            <Input id="pw" type="password" required minLength={8} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
          </div>
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-[15px] font-semibold">
            {busy && <Loader2 className="animate-spin" />} Sign in and accept
          </Button>
          <p className="text-center text-[12.5px] text-oz-faint">
            Signed up with Google? <Link href="/sign-in" className="text-oz-brand-text hover:underline">Sign in with Google</Link>, then open this link again.
          </p>
        </form>
      ) : (
        <form onSubmit={createAndAccept} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-sm text-oz-ink/80">
              Your name
            </Label>
            <Input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="Full name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw" className="text-sm text-oz-ink/80">
              Choose a password
            </Label>
            <Input id="pw" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} placeholder="At least 8 characters" />
          </div>
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-[15px] font-semibold">
            {busy && <Loader2 className="animate-spin" />} Create my admin account
          </Button>
        </form>
      )}
    </div>
  )
}
