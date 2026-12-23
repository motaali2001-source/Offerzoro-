import nodemailer from 'nodemailer'
import { recordEmail } from '@/lib/email-log'

// Outgoing mail goes through your own mailbox over SMTP (Hostinger:
// smtp.hostinger.com, port 465). Set SMTP_HOST, SMTP_PORT, SMTP_USER (the
// full mailbox address) and SMTP_PASS in Vercel. Mail is sent *from* that same
// mailbox, because Hostinger rejects a From address the login doesn't own.

const APP_URL = 'https://offerzoro.com'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

export interface EmailResult {
  success: boolean
  messageId?: string
  /** Plain-language reason, safe to show an admin. */
  error?: string
  /** How long the mail server took to accept (or refuse) the email. */
  ms?: number
}

function smtpPort(): number {
  const port = parseInt(process.env.SMTP_PORT || '465', 10)
  return Number.isFinite(port) && port > 0 ? port : 465
}

/** The mailbox OfferZoro sends from. */
export function senderAddress(): string {
  return (process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'help@offerzoro.com').trim()
}

function getTransporter() {
  const port = smtpPort()
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = SSL from the start; 587 = STARTTLS
    requireTLS: port === 587,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  })
}

/** Turns an SMTP failure into something an admin can act on. */
function describeSmtpError(error: unknown): string {
  const e = error as { code?: string; responseCode?: number; response?: string; message?: string }
  const response = `${e?.response ?? ''} ${e?.message ?? ''}`
  if (e?.code === 'EAUTH' || e?.responseCode === 535) {
    return 'The mail server rejected the login. Check SMTP_USER (the full mailbox address) and SMTP_PASS (that mailbox\'s password).'
  }
  if (e?.code === 'ETIMEDOUT' || e?.code === 'ECONNECTION' || e?.code === 'ESOCKET' || e?.code === 'EDNS') {
    return `Couldn't reach ${process.env.SMTP_HOST || 'the mail server'} on port ${smtpPort()}. Check SMTP_HOST and SMTP_PORT.`
  }
  if (e?.responseCode === 553 || e?.responseCode === 550 || /sender|not owned|relay/i.test(response)) {
    return 'The mail server refused the sender. The From address must be the same mailbox as SMTP_USER.'
  }
  if (e?.responseCode === 421 || e?.responseCode === 451 || e?.responseCode === 452 || /limit|quota|too many/i.test(response)) {
    return 'The mail server is limiting how much we send right now (daily limit reached?). Try again later.'
  }
  return 'The email could not be sent. Check the SMTP settings in Vercel.'
}

export async function sendEmail({ to, subject, html, text }: EmailOptions): Promise<EmailResult> {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error('[email] not configured: set SMTP_HOST, SMTP_USER and SMTP_PASS')
    return { success: false, error: 'Email is not set up yet.' }
  }

  const from = senderAddress()
  const fromName = (process.env.SMTP_FROM_NAME || 'OfferZoro').replace(/["<>]/g, '')

  // Timed from the first connection to the mail server accepting the message,
  // so a slow email shows whether the wait was here or after the handoff.
  const started = Date.now()
  const domain = to.split('@')[1] || 'unknown'
  try {
    const info = await getTransporter().sendMail({
      from: `"${fromName}" <${from}>`,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      replyTo: from,
    })
    const ms = Date.now() - started
    const reply = typeof info.response === 'string' ? info.response : ''
    console.log(`[email] accepted in ${ms} ms, to ${domain}: "${subject}" (${reply.slice(0, 120)})`)
    await recordEmail({ recipient: to, subject, ok: true, ms, reply })
    return { success: true, messageId: info.messageId, ms }
  } catch (error) {
    const ms = Date.now() - started
    const reason = describeSmtpError(error)
    const e = error as { code?: string; responseCode?: number; response?: string }
    console.error('[email] send failed after', ms, 'ms:', e?.code ?? '', e?.responseCode ?? '', reason)
    await recordEmail({ recipient: to, subject, ok: false, ms, reply: e?.response ?? null, error: reason })
    return { success: false, error: reason, ms }
  }
}

/** Logs in to the mail server without sending anything. */
export async function checkEmailConnection(): Promise<EmailResult> {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return { success: false, error: 'Email is not set up yet.' }
  }
  try {
    await getTransporter().verify()
    return { success: true }
  } catch (error) {
    return { success: false, error: describeSmtpError(error) }
  }
}

// Header and footer shared by every email. The mark is a hosted PNG so it
// shows in Gmail and Outlook (they don't render SVG).
const BRAND_HEADER = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="vertical-align: middle; line-height: 0;"><img src="${APP_URL}/email/offerzoro-mark.png" width="29" height="26" alt="" style="display: block; border: 0; outline: none;"></td><td style="padding-left: 8px; vertical-align: middle; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: -1px; font-family: -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">offerzoro</td></tr></table>`

const emailFooter = `
  <div style="margin: 8px 32px 0; padding: 20px 0 28px; border-top: 1px solid #E7E1FB;">
    <p style="text-align: center; color: #5B5480; font-size: 11px; line-height: 1.6; margin: 0;">
      You're getting this email because of activity on your OfferZoro account.<br>
      Questions? Just reply to this email.<br>
      <a href="${APP_URL}" style="color: #5B5480; text-decoration: underline;">offerzoro.com</a>
    </p>
  </div>
`

// ==================== EMAIL TEMPLATES ====================

export async function sendWelcomeEmail(to: string, name: string) {
  const plainText = `Welcome to OfferZoro, ${name}!

Your publisher account has been created successfully. You can now start promoting offers and earning commissions.

Visit your dashboard: ${APP_URL}/publisher

Thank you for joining OfferZoro!

---
This email was sent by OfferZoro. If you have questions, reply to this email.`

  return sendEmail({
    to,
    subject: `Welcome to OfferZoro, ${name}!`,
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <meta http-equiv="X-UA-Compatible" content="IE=edge">
          <title>Welcome to OfferZoro</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0; -webkit-font-smoothing: antialiased;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">Welcome, ${name}!</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Your publisher account has been created successfully. You can now start promoting offers and earning commissions.
              </p>
              <div style="text-align: center; margin: 32px 0;">
                <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                  Go to Dashboard
                </a>
              </div>
              <p style="color: #8C86A8; line-height: 1.6; margin: 0; font-size: 14px;">
                Thank you for joining OfferZoro!
              </p>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

export async function sendPublisherApprovedEmail(to: string, name: string) {
  const plainText = `Congratulations ${name}!

Your OfferZoro publisher account has been approved. You can now browse offers, get your tracking links, and start earning commissions.

Browse offers: ${APP_URL}/publisher/offers

---
This email was sent by OfferZoro.`

  return sendEmail({
    to,
    subject: 'Your OfferZoro Account is Approved',
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Account Approved</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px; text-align: center;">
              <div style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600; margin-bottom: 20px;">
                Approved
              </div>
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">Congratulations, ${name}!</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Your publisher account has been approved. You can now browse offers, get your tracking links, and start earning commissions.
              </p>
              <a href="${APP_URL}/publisher/offers" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                Browse Offers
              </a>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

export async function sendOfferApprovedEmail(to: string, name: string, offerName: string, trackingLink: string) {
  const plainText = `Hi ${name},

Great news! Your application for "${offerName}" has been approved.

Your Tracking Link: ${trackingLink}

View your dashboard: ${APP_URL}/publisher

---
This email was sent by OfferZoro.`

  return sendEmail({
    to,
    subject: `Your application for "${offerName}" has been approved`,
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Offer Approved</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px;">
              <div style="text-align: center; margin-bottom: 20px;">
                <span style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600;">Approved</span>
              </div>
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">Hi ${name},</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 16px; font-size: 15px;">
                Great news! Your application for <strong style="color: #1C1442;">${offerName}</strong> has been approved.
              </p>
              <div style="background-color: #F5F2FF; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="color: #8C86A8; font-size: 12px; margin: 0 0 8px;">Your Tracking Link</p>
                <code style="color: #166534; font-size: 12px; word-break: break-all;">${trackingLink}</code>
              </div>
              <div style="text-align: center;">
                <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                  View Dashboard
                </a>
              </div>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

export async function sendOfferRejectedEmail(to: string, name: string, offerName: string, reason?: string) {
  const plainText = `Hi ${name},

Unfortunately, your application for "${offerName}" was not approved at this time.

${reason ? `Reason: ${reason}` : ''}

You can browse other offers that might be a better fit: ${APP_URL}/publisher/offers

---
This email was sent by OfferZoro.`

  return sendEmail({
    to,
    subject: `Update on your application for "${offerName}"`,
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Application Update</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">Hi ${name},</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 16px; font-size: 15px;">
                Unfortunately, your application for <strong style="color: #1C1442;">${offerName}</strong> was not approved at this time.
              </p>
              ${reason ? `
              <div style="background-color: #fef2f2; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="color: #8C86A8; font-size: 12px; margin: 0 0 8px;">Reason</p>
                <p style="color: #991b1b; margin: 0;">${reason}</p>
              </div>
              ` : ''}
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 14px;">
                You can browse other offers that might be a better fit.
              </p>
              <div style="text-align: center;">
                <a href="${APP_URL}/publisher/offers" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                  Browse Offers
                </a>
              </div>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

export async function sendPayoutRequestedEmail(to: string, name: string, amount: string) {
  const plainText = `Hi ${name},

We have received your payout request for ${amount}.

Payment terms: Net 45. You will receive payment within 45 days of the request date.

View your publisher dashboard: ${APP_URL}/publisher

---
This email was sent by OfferZoro.`

  return sendEmail({
    to,
    subject: `Payout Request Received - ${amount}`,
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Payout Request Received</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">Hi ${name},</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 20px; font-size: 15px;">
                We have received your payout request.
              </p>
              <div style="background-color: #F5F2FF; border-radius: 8px; padding: 20px; margin-bottom: 24px; text-align: center;">
                <p style="color: #8C86A8; font-size: 13px; margin: 0 0 8px;">Requested Amount</p>
                <p style="color: #166534; font-size: 32px; font-weight: 700; margin: 0;">${amount}</p>
              </div>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 14px;">
                <strong>Payment terms: Net 45.</strong> You will receive payment within 45 days of the request date.
              </p>
              <div style="text-align: center;">
                <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                  View Publisher Dashboard
                </a>
              </div>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

export async function sendPayoutProcessedEmail(to: string, name: string, amount: string, method: string, transactionId?: string) {
  const plainText = `Hi ${name},

Your payout has been processed and sent!

Amount: ${amount}
Method: ${method}
${transactionId ? `Transaction ID: ${transactionId}` : ''}

View details: ${APP_URL}/publisher

---
This email was sent by OfferZoro.`

  return sendEmail({
    to,
    subject: 'Your Payout Has Been Processed',
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Payout Processed</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px; text-align: center;">
              <div style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600; margin-bottom: 20px;">
                Paid
              </div>
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">Hi ${name},</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Your payout has been processed and sent!
              </p>
              <div style="background-color: #F5F2FF; border-radius: 8px; padding: 20px; margin-bottom: 24px; text-align: left;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #8C86A8;">Amount</span>
                  <span style="color: #166534; font-weight: 600;">${amount}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #8C86A8;">Method</span>
                  <span style="color: #1C1442;">${method}</span>
                </div>
                ${transactionId ? `
                <div style="display: flex; justify-content: space-between;">
                  <span style="color: #8C86A8;">Transaction ID</span>
                  <span style="color: #1C1442; font-family: monospace;">${transactionId}</span>
                </div>
                ` : ''}
              </div>
              <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                View Details
              </a>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

export async function sendConversionNotificationEmail(to: string, name: string, offerName: string, payout: string) {
  const plainText = `Hi ${name},

You just earned a commission!

Offer: ${offerName}
Commission Earned: ${payout}

View your dashboard: ${APP_URL}/publisher

---
This email was sent by OfferZoro.`

  return sendEmail({
    to,
    subject: `New Conversion: ${offerName}`,
    text: plainText,
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>New Conversion</title>
        </head>
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F5F2FF; color: #1C1442; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
            <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
              ${BRAND_HEADER}
            </div>
            <div style="padding: 32px; text-align: center;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">New Conversion!</h2>
              <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Hi ${name}, you just earned a commission!
              </p>
              <div style="background-color: #F5F2FF; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
                <p style="color: #8C86A8; font-size: 12px; margin: 0 0 4px;">Offer</p>
                <p style="color: #1C1442; font-weight: 500; margin: 0 0 16px;">${offerName}</p>
                <p style="color: #8C86A8; font-size: 12px; margin: 0 0 4px;">Commission Earned</p>
                <p style="color: #166534; font-size: 28px; font-weight: 700; margin: 0;">${payout}</p>
              </div>
              <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                View Dashboard
              </a>
            </div>
            ${emailFooter}
          </div>
        </body>
      </html>
    `,
  })
}

type OtpPurpose = 'login' | 'reset' | 'verify' | 'payout'

export async function sendOtpEmail(email: string, otp: string, purpose: OtpPurpose) {
  const config = {
    login: {
      subject: 'Your OfferZoro login code',
      heading: 'Confirm your login',
      message: 'Use the verification code below to finish signing in to your account.',
    },
    reset: {
      subject: 'Reset your OfferZoro password',
      heading: 'Password reset code',
      message: 'Use the verification code below to reset your password. If you did not request this, you can safely ignore this email.',
    },
    payout: {
      subject: 'Confirm your new payout details',
      heading: 'Confirm your payout details',
      message: 'Someone (hopefully you) asked to change where your OfferZoro payouts are sent. Enter this code to confirm. If it was not you, ignore this email and contact support.',
    },
    verify: {
      subject: 'Verify your OfferZoro email',
      heading: 'Verify your email',
      message: 'Welcome to OfferZoro! Use the verification code below to confirm your email address and activate your account.',
    },
  }[purpose]

  return sendEmail({
    to: email,
    subject: config.subject,
    text: `${config.heading}\n\nYour verification code is: ${otp}\n\nThis code expires in 5 minutes.`,
    html: `
      <!DOCTYPE html>
      <html>
        <body style="margin: 0; padding: 0; background-color: #F5F2FF; font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <div style="max-width: 520px; margin: 0 auto; padding: 40px 16px;">
            <div style="background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
              <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
                ${BRAND_HEADER}
              </div>
              <div style="padding: 32px; text-align: center;">
                <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 12px; color: #1C1442;">${config.heading}</h2>
                <p style="color: #5B5480; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                  ${config.message}
                </p>
                <div style="background-color: #F5F2FF; border: 1px solid #E7E1FB; border-radius: 18px; padding: 22px; margin-bottom: 20px;">
                  <p style="color: #5537EE; font-size: 38px; font-weight: 700; letter-spacing: 12px; margin: 0; font-family: 'Geist Mono', 'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace;">${otp}</p>
                </div>
                <p style="color: #ABA5C6; font-size: 13px; margin: 0;">
                  This code expires in 5 minutes. Do not share it with anyone.
                </p>
              </div>
              ${emailFooter}
            </div>
          </div>
        </body>
      </html>
    `,
  })
}

/** A short branded email so an admin can confirm sending works end to end. */
export async function sendTestEmail(to: string) {
  const when = new Date().toUTCString()
  return sendEmail({
    to,
    subject: 'OfferZoro email is working',
    text: `This is a test email from OfferZoro.\n\nIf you can read this, verification codes and account emails will reach your publishers.\n\nSent ${when} from ${senderAddress()}.`,
    html: `
      <!DOCTYPE html>
      <html>
        <body style="margin: 0; padding: 0; background-color: #F5F2FF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <div style="max-width: 520px; margin: 0 auto; padding: 40px 16px;">
            <div style="background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
              <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(124,92,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
                ${BRAND_HEADER}
              </div>
              <div style="padding: 32px;">
                <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 12px; color: #1C1442;">Email is working</h2>
                <p style="color: #5B5480; line-height: 1.6; margin: 0 0 16px; font-size: 15px;">
                  If you can read this, verification codes and account emails will reach your publishers.
                </p>
                <p style="color: #ABA5C6; font-size: 13px; margin: 0;">Sent ${when} from ${senderAddress()}.</p>
              </div>
              ${emailFooter}
            </div>
          </div>
        </body>
      </html>
    `,
  })
}

/** Escape text for use inside email HTML. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
}

/**
 * A simple branded email: heading, a few paragraphs, an optional quote box
 * (e.g. a chat message) and an optional button. All text is escaped here.
 */
export async function sendBrandedEmail(opts: {
  to: string
  subject: string
  heading: string
  paragraphs: string[]
  quote?: string
  cta?: { label: string; url: string }
}) {
  const paras = opts.paragraphs
    .map((p) => `<p style="color: #5B5480; line-height: 1.6; margin: 0 0 14px; font-size: 15px;">${escapeHtml(p)}</p>`)
    .join("")
  const quote = opts.quote
    ? `<div style="background-color: #F5F2FF; border: 1px solid #E7E1FB; border-radius: 14px; padding: 16px 18px; margin: 6px 0 20px; color: #1C1442; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(opts.quote)}</div>`
    : ""
  const cta = opts.cta
    ? `<div style="text-align: center; margin: 26px 0 8px;"><a href="${escapeHtml(opts.cta.url)}" style="display: inline-block; background-color: #7C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">${escapeHtml(opts.cta.label)}</a></div>`
    : ""
  const text = [opts.heading, "", ...opts.paragraphs, ...(opts.quote ? ["", opts.quote] : []), ...(opts.cta ? ["", `${opts.cta.label}: ${opts.cta.url}`] : [])].join("\n")
  return sendEmail({
    to: opts.to,
    subject: opts.subject,
    text,
    html: `
      <!DOCTYPE html>
      <html>
        <body style="margin: 0; padding: 0; background-color: #F5F2FF; font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <div style="max-width: 520px; margin: 0 auto; padding: 40px 16px;">
            <div style="background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E7E1FB;">
              <div style="background-color: #1C1442; background-image: radial-gradient(120% 140% at 100% 100%, rgba(106,76,255, 0.55), rgba(28,20,66, 0) 60%); padding: 28px 32px; text-align: left;">
                ${BRAND_HEADER}
              </div>
              <div style="padding: 32px;">
                <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #1C1442;">${escapeHtml(opts.heading)}</h2>
                ${paras}
                ${quote}
                ${cta}
              </div>
              ${emailFooter}
            </div>
          </div>
        </body>
      </html>
    `,
  })
}

