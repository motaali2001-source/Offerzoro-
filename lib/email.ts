import nodemailer from 'nodemailer'

// Create a fresh transporter each time to ensure env vars are read correctly
function getTransporter() {
  const port = parseInt(process.env.SMTP_PORT || '465')
  const secure = port === 465 // Use SSL for port 465
  
  console.log('[v0] Creating SMTP transporter with host:', process.env.SMTP_HOST, 'port:', port, 'secure:', secure)
  
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: port,
    secure: secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false, // Allow self-signed certs
    },
    connectionTimeout: 30000,
    greetingTimeout: 30000,
    socketTimeout: 60000,
  })
}

const APP_URL = 'https://offerzoro.com'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

export async function sendEmail({ to, subject, html, text }: EmailOptions) {
  console.log('[v0] sendEmail called with to:', to, 'subject:', subject)
  
  const smtpHost = process.env.SMTP_HOST
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS
  const fromEmail = process.env.SMTP_FROM_EMAIL || 'support@offerzoro.com'
  const fromName = process.env.SMTP_FROM_NAME || 'OfferZoro'
  
  // Check if SMTP is configured
  if (!smtpHost || !smtpUser || !smtpPass) {
    console.error('[v0] Email not configured - missing SMTP environment variables')
    console.error('[v0] SMTP_HOST:', smtpHost ? 'set' : 'missing')
    console.error('[v0] SMTP_USER:', smtpUser ? 'set' : 'missing')
    console.error('[v0] SMTP_PASS:', smtpPass ? 'set' : 'missing')
    return { success: false, error: 'Email not configured' }
  }
  
  console.log('[v0] SMTP configured, attempting to send email...')
  
  try {
    const info = await getTransporter().sendMail({
      from: `${fromName} <${fromEmail}>`,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(),
      headers: {
        'X-Priority': '3',
        'X-Mailer': 'OfferZoro Mailer',
        'List-Unsubscribe': `<mailto:${fromEmail}?subject=Unsubscribe>`,
        'Precedence': 'bulk',
      },
      replyTo: fromEmail,
    })
    console.log('[v0] Email sent successfully:', info.messageId)
    return { success: true, messageId: info.messageId }
  } catch (error) {
    console.error('[v0] Email send error:', error)
    return { success: false, error }
  }
}

// Common email footer for CAN-SPAM compliance
const emailFooter = `
  <div style="margin: 8px 32px 0; padding: 20px 0 28px; border-top: 1px solid #E4E2EE;">
    <p style="text-align: center; color: #5E5C75; font-size: 11px; line-height: 1.5; margin: 0;">
      This email was sent by OfferZoro.<br>
      If you have questions, reply to this email or contact us at support@offerzoro.com<br><br>
      You received this email because you have an account with OfferZoro.<br>
      <a href="${APP_URL}/unsubscribe" style="color: #5E5C75; text-decoration: underline;">Unsubscribe</a> from these emails.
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0; -webkit-font-smoothing: antialiased;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">Welcome, ${name}!</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Your publisher account has been created successfully. You can now start promoting offers and earning commissions.
              </p>
              <div style="text-align: center; margin: 32px 0;">
                <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
                  Go to Dashboard
                </a>
              </div>
              <p style="color: #8A889E; line-height: 1.6; margin: 0; font-size: 14px;">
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px; text-align: center;">
              <div style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600; margin-bottom: 20px;">
                Approved
              </div>
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">Congratulations, ${name}!</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Your publisher account has been approved. You can now browse offers, get your tracking links, and start earning commissions.
              </p>
              <a href="${APP_URL}/publisher/offers" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px;">
              <div style="text-align: center; margin-bottom: 20px;">
                <span style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600;">Approved</span>
              </div>
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">Hi ${name},</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 16px; font-size: 15px;">
                Great news! Your application for <strong style="color: #0B0A1F;">${offerName}</strong> has been approved.
              </p>
              <div style="background-color: #F2F1F8; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="color: #8A889E; font-size: 12px; margin: 0 0 8px;">Your Tracking Link</p>
                <code style="color: #166534; font-size: 12px; word-break: break-all;">${trackingLink}</code>
              </div>
              <div style="text-align: center;">
                <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">Hi ${name},</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 16px; font-size: 15px;">
                Unfortunately, your application for <strong style="color: #0B0A1F;">${offerName}</strong> was not approved at this time.
              </p>
              ${reason ? `
              <div style="background-color: #fef2f2; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <p style="color: #8A889E; font-size: 12px; margin: 0 0 8px;">Reason</p>
                <p style="color: #991b1b; margin: 0;">${reason}</p>
              </div>
              ` : ''}
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 14px;">
                You can browse other offers that might be a better fit.
              </p>
              <div style="text-align: center;">
                <a href="${APP_URL}/publisher/offers" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">Hi ${name},</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 20px; font-size: 15px;">
                We have received your payout request.
              </p>
              <div style="background-color: #F2F1F8; border-radius: 8px; padding: 20px; margin-bottom: 24px; text-align: center;">
                <p style="color: #8A889E; font-size: 13px; margin: 0 0 8px;">Requested Amount</p>
                <p style="color: #166534; font-size: 32px; font-weight: 700; margin: 0;">${amount}</p>
              </div>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 14px;">
                <strong>Payment terms: Net 45.</strong> You will receive payment within 45 days of the request date.
              </p>
              <div style="text-align: center;">
                <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px; text-align: center;">
              <div style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600; margin-bottom: 20px;">
                Paid
              </div>
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">Hi ${name},</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Your payout has been processed and sent!
              </p>
              <div style="background-color: #F2F1F8; border-radius: 8px; padding: 20px; margin-bottom: 24px; text-align: left;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #8A889E;">Amount</span>
                  <span style="color: #166534; font-weight: 600;">${amount}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #8A889E;">Method</span>
                  <span style="color: #0B0A1F;">${method}</span>
                </div>
                ${transactionId ? `
                <div style="display: flex; justify-content: space-between;">
                  <span style="color: #8A889E;">Transaction ID</span>
                  <span style="color: #0B0A1F; font-family: monospace;">${transactionId}</span>
                </div>
                ` : ''}
              </div>
              <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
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
        <body style="font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F2F1F8; color: #0B0A1F; padding: 40px 16px; margin: 0;">
          <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
            <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
            </div>
            <div style="padding: 32px; text-align: center;">
              <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 14px; color: #0B0A1F;">New Conversion!</h2>
              <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                Hi ${name}, you just earned a commission!
              </p>
              <div style="background-color: #F2F1F8; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
                <p style="color: #8A889E; font-size: 12px; margin: 0 0 4px;">Offer</p>
                <p style="color: #0B0A1F; font-weight: 500; margin: 0 0 16px;">${offerName}</p>
                <p style="color: #8A889E; font-size: 12px; margin: 0 0 4px;">Commission Earned</p>
                <p style="color: #166534; font-size: 28px; font-weight: 700; margin: 0;">${payout}</p>
              </div>
              <a href="${APP_URL}/publisher" style="display: inline-block; background-color: #6C5CFF; color: #ffffff; text-decoration: none; padding: 14px 30px; border-radius: 999px; font-weight: 600; font-size: 15px;">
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

type OtpPurpose = 'login' | 'reset' | 'verify'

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
        <body style="margin: 0; padding: 0; background-color: #F2F1F8; font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <div style="max-width: 520px; margin: 0 auto; padding: 40px 16px;">
            <div style="background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #E4E2EE;">
              <div style="background-color: #0B0A1F; background-image: radial-gradient(120% 140% at 100% 100%, rgba(108, 92, 255, 0.55), rgba(11, 10, 31, 0) 60%); padding: 28px 32px; text-align: left;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;"><tr><td style="width: 36px; height: 36px; border-radius: 11px; background-color: #6C5CFF; background-image: linear-gradient(135deg, #8B7CFF, #5B4BF0); text-align: center; vertical-align: middle; color: #ffffff; font-weight: 700; font-size: 17px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">A</td><td style="padding-left: 10px; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.4px; font-family: &#39;Geist&#39;, -apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, Roboto, Helvetica, Arial, sans-serif;">OfferZoro</td></tr></table>
              </div>
              <div style="padding: 32px; text-align: center;">
                <h2 style="font-size: 22px; font-weight: 600; letter-spacing: -0.3px; margin: 0 0 12px; color: #0B0A1F;">${config.heading}</h2>
                <p style="color: #5E5C75; line-height: 1.6; margin: 0 0 24px; font-size: 15px;">
                  ${config.message}
                </p>
                <div style="background-color: #F2F1F8; border: 1px solid #E4E2EE; border-radius: 18px; padding: 22px; margin-bottom: 20px;">
                  <p style="color: #5B4BF0; font-size: 38px; font-weight: 700; letter-spacing: 12px; margin: 0; font-family: 'Geist Mono', 'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace;">${otp}</p>
                </div>
                <p style="color: #A3A1BD; font-size: 13px; margin: 0;">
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
