"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, KeyRound, Laptop, Loader2, LogOut, Mail, MessageCircle, Phone, Send, ShieldCheck, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { LocalTime } from "@/components/shared/local-time"
import { Label as CardLabel, Surface } from "@/components/publisher/studio"
import { changeMyPassword, setMyNotification, setMyPassword, signOutDevice, updateMyContacts } from "@/app/actions/publisher-account"
import { NOTIFY_OPTIONS, TRAFFIC_SOURCES, type NotifyPrefs } from "@/lib/publisher/account-options"
import type { AccountSession } from "@/lib/publisher/account"
import { cn } from "@/lib/utils"

function Field({ label, htmlFor, hint, icon: Icon, children }: { label: string; htmlFor?: string; hint?: string; icon?: typeof Send; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="flex items-center gap-1.5 text-[13.5px] font-medium text-white/85">
        {Icon && <Icon className="h-3.5 w-3.5 text-white/45" />}
        {label}
      </label>
      {children}
      {hint && <p className="text-[12.5px] text-white/40">{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------- contacts -- */

export function ContactsForm({ initial }: { initial: { telegram: string; skype: string; whatsapp: string; trafficSources: string[] } }) {
  const router = useRouter()
  const [form, setForm] = useState(initial)
  const [baseline, setBaseline] = useState(initial)
  const [busy, start] = useTransition()
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline)

  function toggle(key: string) {
    setForm((f) => ({ ...f, trafficSources: f.trafficSources.includes(key) ? f.trafficSources.filter((k) => k !== key) : [...f.trafficSources, key] }))
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await updateMyContacts(form)
          if ("error" in r) return void toast.error(r.error)
          setForm(r.saved)
          setBaseline(r.saved)
          toast.success("Contacts saved")
          router.refresh()
        })
      }}
    >
      <Surface className="p-5 sm:p-6">
        <CardLabel>Messengers</CardLabel>
        <p className="mt-1 text-[13px] text-white/45">How your account manager can reach you quickly. Only our team sees these.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Telegram" htmlFor="c-tg" icon={Send}>
            <Input id="c-tg" value={form.telegram} onChange={(e) => setForm({ ...form, telegram: e.target.value })} placeholder="@username" autoComplete="off" />
          </Field>
          <Field label="WhatsApp" htmlFor="c-wa" icon={Phone}>
            <Input id="c-wa" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="+91 98765 43210" inputMode="tel" />
          </Field>
          <Field label="Skype" htmlFor="c-sk" icon={MessageCircle}>
            <Input id="c-sk" value={form.skype} onChange={(e) => setForm({ ...form, skype: e.target.value })} placeholder="live:yourname" autoComplete="off" />
          </Field>
        </div>
      </Surface>

      <Surface className="p-5 sm:p-6">
        <CardLabel>Your traffic</CardLabel>
        <p className="mt-1 text-[13px] text-white/45">Where your users come from. It helps us suggest the offers that pay best for you.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {TRAFFIC_SOURCES.map((t) => {
            const on = form.trafficSources.includes(t.key)
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                  on ? "border-[#8C70FF] bg-[#8C70FF]/15 text-white" : "border-white/[0.1] bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white",
                )}
              >
                {on && <Check className="h-3.5 w-3.5 text-[#C2B6FF]" />}
                {t.label}
              </button>
            )
          })}
        </div>
      </Surface>

      <Button type="submit" variant="bright" disabled={busy || !dirty} className="h-12 w-full rounded-full text-[15px] font-semibold sm:w-auto sm:px-8">
        {busy && <Loader2 className="animate-spin" />} {dirty ? "Save contacts" : "Saved"}
      </Button>
    </form>
  )
}

/* -------------------------------------------------------------- emails -- */

export function NotificationSettings({ initial, email }: { initial: NotifyPrefs; email: string }) {
  const [prefs, setPrefs] = useState(initial)
  const [saving, setSaving] = useState<string | null>(null)

  async function flip(key: keyof NotifyPrefs, on: boolean) {
    setPrefs((p) => ({ ...p, [key]: on }))
    setSaving(key)
    const r = await setMyNotification(key, on)
    setSaving(null)
    if ("error" in r) {
      setPrefs((p) => ({ ...p, [key]: !on }))
      toast.error(r.error)
    } else {
      toast.success(on ? "Emails turned on" : "Emails turned off")
    }
  }

  return (
    <Surface className="overflow-hidden">
      <div className="p-5 pb-4 sm:p-6 sm:pb-4">
        <CardLabel>Emails</CardLabel>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-white/45">
          <Mail className="h-3.5 w-3.5" /> Sent to {email}
        </p>
      </div>
      <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
        {NOTIFY_OPTIONS.map((o) => (
          <li key={o.key} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <p className="text-[14.5px] font-medium text-white">{o.label}</p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/45">{o.text}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {saving === o.key && <Loader2 className="h-4 w-4 animate-spin text-white/40" />}
              <Switch checked={prefs[o.key]} onCheckedChange={(v) => flip(o.key, v)} aria-label={`${o.label} emails`} />
            </div>
          </li>
        ))}
        <li className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[14.5px] font-medium text-white/70">Security and sign-in</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/40">Codes and account alerts. Always on, to keep your money safe.</p>
          </div>
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#3DDC97]" />
        </li>
      </ul>
    </Surface>
  )
}

/* ------------------------------------------------------------ security -- */

export function SecurityPanel({ hasPassword, google, sessions }: { hasPassword: boolean; google: boolean; sessions: AccountSession[] }) {
  const router = useRouter()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [others, setOthers] = useState(true)
  const [busy, start] = useTransition()
  const [deviceBusy, setDeviceBusy] = useState<string | null>(null)
  const otherCount = sessions.filter((s) => !s.current).length
  const strong = next.length >= 12 && /[A-Z]/.test(next) && /[0-9]/.test(next)
  const strength = next.length === 0 ? 0 : next.length < 8 ? 1 : strong ? 3 : 2

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (next.length < 8) return void toast.error("Use at least 8 characters.")
    if (next !== confirm) return void toast.error("The two new passwords don't match.")
    start(async () => {
      const r = hasPassword ? await changeMyPassword(current, next, others) : await setMyPassword(next)
      if ("error" in r) return void toast.error(r.error)
      toast.success(hasPassword ? "Password changed" : "Password set. You can now sign in with email too.")
      setCurrent("")
      setNext("")
      setConfirm("")
      router.refresh()
    })
  }

  async function signOut(id?: string) {
    setDeviceBusy(id ?? "all")
    const r = await signOutDevice(id)
    setDeviceBusy(null)
    if ("error" in r) return void toast.error(r.error)
    toast.success(id ? "Device signed out" : "Signed out everywhere else")
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <Surface className="p-5 sm:p-6">
        <CardLabel>Sign-in methods</CardLabel>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {[
            { label: "Email and password", on: hasPassword, icon: KeyRound },
            { label: "Google", on: google, icon: Mail },
          ].map((m) => (
            <div key={m.label} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
              <m.icon className="h-4 w-4 text-white/50" />
              <span className="flex-1 text-[14px] text-white">{m.label}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", m.on ? "bg-[#10B981]/15 text-[#3DDC97]" : "bg-white/[0.06] text-white/45")}>
                {m.on ? "On" : "Off"}
              </span>
            </div>
          ))}
        </div>
      </Surface>

      <Surface className="p-5 sm:p-6">
        <CardLabel>{hasPassword ? "Change password" : "Set a password"}</CardLabel>
        <p className="mt-1 text-[13px] text-white/45">
          {hasPassword ? "Use at least 8 characters. A long phrase is easiest to remember." : "You sign in with Google. Add a password to also sign in with your email."}
        </p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          {hasPassword && (
            <Field label="Current password" htmlFor="pw-current">
              <Input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password" htmlFor="pw-new">
              <Input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required />
              <div className="flex gap-1" aria-hidden="true">
                {[1, 2, 3].map((i) => (
                  <span key={i} className={cn("h-1 flex-1 rounded-full", strength >= i ? (strength === 1 ? "bg-[#FF8080]" : strength === 2 ? "bg-[#F6C454]" : "bg-[#3DDC97]") : "bg-white/[0.08]")} />
                ))}
              </div>
            </Field>
            <Field label="Repeat new password" htmlFor="pw-confirm">
              <Input id="pw-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            </Field>
          </div>
          {hasPassword && otherCount > 0 && (
            <label className="flex items-center gap-3 text-[13.5px] text-white/70">
              <Switch checked={others} onCheckedChange={setOthers} aria-label="Sign out other devices" />
              Also sign out my {otherCount} other device{otherCount === 1 ? "" : "s"}
            </label>
          )}
          <Button type="submit" variant="bright" disabled={busy || !next || !confirm || (hasPassword && !current)} className="h-11 rounded-full px-6 font-semibold">
            {busy && <Loader2 className="animate-spin" />} {hasPassword ? "Change password" : "Set password"}
          </Button>
        </form>
      </Surface>

      <Surface className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-5 pb-4 sm:p-6 sm:pb-4">
          <div>
            <CardLabel>Devices</CardLabel>
            <p className="mt-1 text-[13px] text-white/45">Where you&apos;re signed in. Sign out anything you don&apos;t recognise.</p>
          </div>
          {otherCount > 0 && (
            <Button variant="frost" size="sm" disabled={deviceBusy !== null} onClick={() => signOut()} className="shrink-0 rounded-full">
              {deviceBusy === "all" ? <Loader2 className="animate-spin" /> : <LogOut />} Sign out others
            </Button>
          )}
        </div>
        <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-white/60">
                {/Android|iPhone/.test(s.device) ? <Smartphone className="h-[18px] w-[18px]" /> : <Laptop className="h-[18px] w-[18px]" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-white">
                  {s.device}
                  {s.current && <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-medium text-[#3DDC97]">This device</span>}
                </p>
                <p className="truncate text-[12.5px] text-white/45">
                  {s.ip ? `${s.ip} · ` : ""}active <LocalTime value={s.lastActive} mode="short" />
                </p>
              </div>
              {!s.current && (
                <button
                  type="button"
                  onClick={() => signOut(s.id)}
                  disabled={deviceBusy !== null}
                  className="shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-medium text-white/55 hover:bg-white/[0.05] hover:text-white disabled:opacity-40"
                >
                  {deviceBusy === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign out"}
                </button>
              )}
            </li>
          ))}
        </ul>
      </Surface>
    </div>
  )
}
