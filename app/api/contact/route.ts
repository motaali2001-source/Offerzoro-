import { NextResponse } from "next/server"
import { z } from "zod"
import { hasDatabase } from "@/lib/db/url"
import { recentRequestsFromIp, saveContactRequest } from "@/lib/contact"
import { sendEmail } from "@/lib/email"
import { emailDeliveryConfigured } from "@/lib/email-config"
import { listedAdminEmails } from "@/lib/admin-bootstrap"

const TOPICS = ["advertising", "publishing", "partnership", "support", "newsletter", "other"] as const

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null))

const schema = z.object({
  name: z.string().trim().min(1, "Please tell us your name").max(120),
  email: z.string().trim().email("Please enter a valid email").max(200),
  company: optionalText(160),
  role: optionalText(120),
  website: optionalText(300),
  country: optionalText(80),
  topic: z.enum(TOPICS).default("other"),
  message: optionalText(4000),
  consent: z.literal(true, { errorMap: () => ({ message: "Please accept the privacy policy" }) }),
  // Honeypot: real people never see or fill this field.
  company_url: z.string().max(0).optional(),
})

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    if (first?.path[0] === "company_url") return NextResponse.json({ ok: true })
    return NextResponse.json({ error: first?.message || "Please check the form" }, { status: 400 })
  }
  const data = parsed.data

  if (!hasDatabase()) {
    return NextResponse.json({ error: "Messages can't be received right now. Please email support@offerzoro.com." }, { status: 503 })
  }

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || request.headers.get("x-real-ip") || null
  try {
    if (ip && (await recentRequestsFromIp(ip)) >= 5) {
      return NextResponse.json({ error: "Too many messages. Please try again later or email support@offerzoro.com." }, { status: 429 })
    }
    await saveContactRequest({
      name: data.name,
      email: data.email,
      company: data.company,
      role: data.role,
      website: data.website,
      country: data.country,
      topic: data.topic,
      message: data.message,
      ipAddress: ip,
    })
  } catch (error) {
    console.error("[contact] Could not save message:", error)
    return NextResponse.json({ error: "Something went wrong. Please email support@offerzoro.com." }, { status: 500 })
  }

  // Let the admins know by email when email is set up. The message is saved
  // either way and shows in Dashboard → Inbox.
  if (emailDeliveryConfigured() && data.topic !== "newsletter") {
    const admins = listedAdminEmails()
    if (admins.length > 0) {
      const rows = [
        ["Name", data.name],
        ["Email", data.email],
        ["Company", data.company],
        ["Role", data.role],
        ["Website", data.website],
        ["Country", data.country],
        ["Topic", data.topic],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#5F6479">${k}</td><td style="padding:4px 0">${escapeHtml(String(v))}</td></tr>`)
        .join("")
      sendEmail({
        to: admins.join(", "),
        subject: `New ${data.topic} enquiry from ${data.name}`,
        html: `<table style="font-family:sans-serif;font-size:14px">${rows}</table><p style="font-family:sans-serif;font-size:14px;white-space:pre-wrap">${escapeHtml(data.message || "")}</p>`,
      }).catch(() => {})
    }
  }

  return NextResponse.json({ ok: true })
}
