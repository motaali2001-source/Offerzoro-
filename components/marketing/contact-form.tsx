"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowRight, Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

const TOPICS = [
  { value: "advertising", label: "Advertising with OfferZoro" },
  { value: "publishing", label: "Monetizing my app or site" },
  { value: "partnership", label: "Partnership" },
  { value: "support", label: "Support" },
  { value: "other", label: "Something else" },
] as const

type Topic = (typeof TOPICS)[number]["value"]

async function send(payload: Record<string, unknown>) {
  const res = await fetch("/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.")
}

/** The "Get in touch" form. Messages are saved and shown in Dashboard → Inbox. */
export function ContactForm({ defaultTopic = "advertising", className }: { defaultTopic?: Topic; className?: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState("")

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const payload = {
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
      company: String(form.get("company") || ""),
      role: String(form.get("role") || ""),
      website: String(form.get("website") || ""),
      country: String(form.get("country") || ""),
      topic: String(form.get("topic") || "other"),
      message: String(form.get("message") || ""),
      consent: form.get("consent") === "on",
      company_url: String(form.get("company_url") || ""),
    }
    if (!payload.consent) {
      setError("Please accept the privacy policy so we can reply.")
      return
    }
    setStatus("sending")
    setError(null)
    try {
      await send(payload)
      setSentTo(payload.email)
      setStatus("sent")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.")
      setStatus("idle")
    }
  }

  if (status === "sent") {
    return (
      <div className={cn("flex flex-col items-center rounded-2xl border border-[#E8EAF0] bg-white px-6 py-14 text-center", className)}>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F8F1] text-[#047857]">
          <Check className="h-6 w-6" strokeWidth={2.5} />
        </span>
        <p className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-[#0F1222]">Thanks, your message is on its way</p>
        <p className="mt-1.5 max-w-sm text-[14.5px] leading-relaxed text-[#5F6479]">We&apos;ll reply to {sentTo}. You can also write to support@offerzoro.com any time.</p>
      </div>
    )
  }

  const field = "space-y-1.5"
  return (
    <form onSubmit={onSubmit} className={cn("rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-7", className)} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={field}>
          <Label htmlFor="cf-name">Full name *</Label>
          <Input id="cf-name" name="name" required autoComplete="name" placeholder="Jane Doe" />
        </div>
        <div className={field}>
          <Label htmlFor="cf-email">Work email *</Label>
          <Input id="cf-email" name="email" type="email" required autoComplete="email" placeholder="jane@company.com" />
        </div>
        <div className={field}>
          <Label htmlFor="cf-company">Company</Label>
          <Input id="cf-company" name="company" autoComplete="organization" placeholder="Company name" />
        </div>
        <div className={field}>
          <Label htmlFor="cf-role">Job title</Label>
          <Input id="cf-role" name="role" autoComplete="organization-title" placeholder="Head of growth" />
        </div>
        <div className={field}>
          <Label htmlFor="cf-website">Website or app link</Label>
          <Input id="cf-website" name="website" inputMode="url" placeholder="https://" />
        </div>
        <div className={field}>
          <Label htmlFor="cf-country">Country</Label>
          <Input id="cf-country" name="country" autoComplete="country-name" placeholder="Country" />
        </div>
        <div className={cn(field, "sm:col-span-2")}>
          <Label htmlFor="cf-topic">What can we help with?</Label>
          <select
            id="cf-topic"
            name="topic"
            defaultValue={defaultTopic}
            className="h-10 w-full rounded-lg border border-[#DFE2EA] bg-white px-3 text-[14px] text-[#0F1222] shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none focus-visible:border-[#5B3DF5] focus-visible:ring-[3px] focus-visible:ring-[#5B3DF5]/15"
          >
            {TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className={cn(field, "sm:col-span-2")}>
          <Label htmlFor="cf-message">Message</Label>
          <Textarea id="cf-message" name="message" rows={4} placeholder="Tell us about your app, audience or goals" className="min-h-[112px] text-[14px]" />
        </div>
        {/* Honeypot for bots: hidden from people and screen readers */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Company URL
            <input name="company_url" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
      </div>
      <label className="mt-5 flex items-start gap-2.5 text-[13px] leading-relaxed text-[#5F6479]">
        <input type="checkbox" name="consent" className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C9CDD8] accent-[#5B3DF5]" />
        <span>
          I agree that OfferZoro may use these details to reply to me, as described in the{" "}
          <Link href="/privacy" className="font-medium text-[#4C2EE6] hover:underline">
            privacy policy
          </Link>
          .
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-[#F7D2D3] bg-[#FDF2F2] px-3 py-2 text-[13.5px] text-[#C2272D]">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="mt-5 w-full sm:w-auto" disabled={status === "sending"}>
        {status === "sending" ? <Loader2 className="animate-spin" /> : null}
        Send message
        {status !== "sending" && <ArrowRight />}
      </Button>
    </form>
  )
}

/** Footer newsletter sign-up. */
export function NewsletterForm() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle")
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get("email") || "")
    setState("sending")
    setError(null)
    try {
      await send({ name: "Newsletter subscriber", email, topic: "newsletter", consent: true })
      setState("done")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.")
      setState("idle")
    }
  }

  if (state === "done") return <p className="text-[14px] font-medium text-[#047857]">You&apos;re subscribed. Thanks!</p>

  return (
    <form onSubmit={onSubmit}>
      <div className="flex items-center gap-2 rounded-xl border border-[#DFE2EA] bg-white p-1.5 pl-3.5 focus-within:border-[#5B3DF5] focus-within:ring-[3px] focus-within:ring-[#5B3DF5]/15">
        <label htmlFor="nl-email" className="sr-only">
          Email address
        </label>
        <input
          id="nl-email"
          name="email"
          type="email"
          required
          placeholder="Your email"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-[#0F1222] outline-none placeholder:text-[#8A8FA3]"
        />
        <Button type="submit" size="icon-sm" aria-label="Subscribe" disabled={state === "sending"}>
          {state === "sending" ? <Loader2 className="animate-spin" /> : <ArrowRight />}
        </Button>
      </div>
      {error && <p className="mt-2 text-[12.5px] text-[#C2272D]">{error}</p>}
      <p className="mt-2 text-[12px] text-[#8A8FA3]">Occasional product updates from OfferZoro.</p>
    </form>
  )
}
