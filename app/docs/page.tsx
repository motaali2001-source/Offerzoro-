'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Copy, Check, ChevronRight, Book, Code, Webhook, Settings, Shield, HelpCircle, Brackets } from 'lucide-react'
import { SiteHeader } from '@/components/home/site-header'
import { HEADER_OFFSET } from '@/components/home/header-offset'
import { Button } from '@/components/ui/button'

export default function DocsPage() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const copyToClipboard = (code: string, id: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(id)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const CodeBlock = ({ code, id, language = 'javascript' }: { code: string; id: string; language?: string }) => (
    <div className="relative group">
      <pre className="bg-gray-900 text-gray-100 rounded-lg p-4 overflow-x-auto text-sm">
        <code>{code}</code>
      </pre>
      <button
        onClick={() => copyToClipboard(code, id)}
        className="absolute top-2 right-2 p-2 bg-gray-700 hover:bg-gray-600 rounded transition-colors"
      >
        {copiedCode === id ? (
          <Check className="h-4 w-4 text-green-400" />
        ) : (
          <Copy className="h-4 w-4 text-gray-300" />
        )}
      </button>
    </div>
  )

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink">
      <SiteHeader />
      <section className={`relative isolate overflow-hidden px-4 pb-14 text-center sm:pb-20 ${HEADER_OFFSET}`}>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#E3D8FF_0%,#EEE7FF_55%,#F7F4FF_100%)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[1000px] -translate-x-1/2 bg-[radial-gradient(circle,rgba(124,92,255,0.28)_1.4px,transparent_1.8px)] bg-[size:15px_15px] [mask-image:radial-gradient(closest-side,black,transparent)]"
        />
        <div className="pt-10 sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#EEE9FD] bg-white px-4 py-1.5 text-[14px] font-extrabold text-[#5537EE] shadow-[0_3px_0_#E4DCFF]">
            <Book className="h-4 w-4" />
            Publisher docs
          </span>
          <p className="mx-auto mt-5 max-w-[760px] text-balance font-display text-[38px] font-semibold leading-[1.04] text-[#1C1442] sm:text-[58px]">
            Everything you need to go live with OfferZoro
          </p>
          <p className="mx-auto mt-4 max-w-[560px] text-[17px] font-semibold leading-[1.6] text-[#6B6589]">
            Embed the offerwall, reward your users with postbacks and get paid.
          </p>
        </div>
      </section>

      <div className="container mx-auto px-4 py-8">
        <div className="flex gap-8">
          {/* Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0">
            <nav className="sticky top-24 space-y-2">
              <div className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">
                Getting Started
              </div>
              <a href="#introduction" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Book className="h-4 w-4" />
                Introduction
              </a>
              <a href="#add-placement" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Settings className="h-4 w-4" />
                Add your Placement
              </a>
              <a href="#integration" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Code className="h-4 w-4" />
                Website Integration
              </a>
              <a href="#api-reference" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50"><Brackets className="h-4 w-4" /> API Reference</a>
              <a href="#postback" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Webhook className="h-4 w-4" />
                Postback Setup
              </a>
              <a href="#security" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Shield className="h-4 w-4" />
                Security
              </a>
              <a href="#faq" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <HelpCircle className="h-4 w-4" />
                FAQ
              </a>
            </nav>
          </aside>

          {/* Main Content */}
          <main className="min-w-0 flex-1 max-w-3xl">
            {/* Introduction */}
            <section id="introduction" className="mb-12">
              <h1 className="mb-4 text-[32px] font-semibold tracking-[-0.035em] sm:text-4xl">Introduction to OfferZoro</h1>
              <p className="text-lg text-muted-foreground mb-6">
                Welcome to the OfferZoro documentation. Here you will find all required information to integrate our offerwall into your website or app in just a few minutes.
              </p>
              <div className="bg-brand-50 border border-brand-200 rounded-lg p-4 mb-6">
                <p className="text-brand-800">
                  <strong>Before moving forward:</strong> Ensure you&apos;re registered on OfferZoro. An account is required to use any of our tools.
                </p>
              </div>
              <div className="flex gap-4">
                <Link href="/sign-up">
                  <Button className="bg-brand-500 hover:bg-brand-600">
                    Sign Up <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/sign-in">
                  <Button variant="outline">
                    Login
                  </Button>
                </Link>
              </div>
            </section>

            {/* Add Placement */}
            <section id="add-placement" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Add your Placement</h2>
              <p className="text-muted-foreground mb-6">
                In order to integrate our OfferZoro Offerwall, first you have to add your app/website placement. Once you have your placement approved, you will have an <strong>API KEY</strong> and a <strong>SECRET KEY</strong> that you will need to integrate our Offerwall.
              </p>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-4">Steps to add your placement</h3>
              <ol className="space-y-4 mb-6">
                <li className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white font-semibold text-sm">1</span>
                  <div>
                    <p className="font-medium">Login or Signup your account with OfferZoro</p>
                    <div className="flex gap-2 mt-2">
                      <Link href="/sign-up">
                        <Button size="sm" variant="outline">Sign Up</Button>
                      </Link>
                      <Link href="/sign-in">
                        <Button size="sm" variant="outline">Login</Button>
                      </Link>
                    </div>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white font-semibold text-sm">2</span>
                  <div>
                    <p className="font-medium">Go to your Publisher Dashboard and click on &quot;Placements&quot;</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white font-semibold text-sm">3</span>
                  <div>
                    <p className="font-medium">Click &quot;Create Placement&quot; and fill up the form</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white font-semibold text-sm">4</span>
                  <div>
                    <p className="font-medium">Allow us up to 24 hours to check your placement request</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Within 24 hours, your account will be approved by our team. After that, make sure to add your postback and reward configs (Exchange Rate, Currency Name, etc.)
                    </p>
                  </div>
                </li>
              </ol>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <p className="text-amber-800">
                  <strong>After approval:</strong> You can either use iFrame or Offers API to access our offers. We advise you to use iFrame if you run a simple Rewarding Platform, otherwise go with Offers API.
                </p>
              </div>
            </section>

            {/* Website Integration */}
            <section id="integration" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Website Integration</h2>
              <p className="text-muted-foreground mb-6">
                If you are looking to integrate the offerwall into your website, either open the offerwall in a new tab or show the offerwall in an iframe.
              </p>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3">JavaScript Integration</h3>
              <p className="text-muted-foreground mb-3">
                Open the offerwall in a new browser tab:
              </p>
              <CodeBlock 
                id="js-integration"
                code={`window.open("https://offerzoro.com/offerwall/[API_KEY]/[USER_ID]")`}
              />

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-8">iFrame Integration</h3>
              <p className="text-muted-foreground mb-3">
                Embed the offerwall directly in your page:
              </p>
              <CodeBlock 
                id="iframe-integration"
                language="html"
                code={`<iframe 
  src="https://offerzoro.com/offerwall/[API_KEY]/[USER_ID]"
  width="100%"
  height="600"
  frameborder="0"
  scrolling="yes">
</iframe>`}
              />

              <div className="bg-[#1C1442]/[0.05] rounded-lg p-4 mt-6">
                <h4 className="font-semibold mb-2">Parameters</h4><CodeBlock id="publisher-click-id" code={`https://offerzoro.com/track/click?offer_id=OFFER_ID&click_id=YOUR_TRACKER_CLICK_ID`} />
                <ul className="space-y-2 text-sm">
                  <li><code className="bg-gray-200 px-1 rounded">[API_KEY]</code> - Your unique API key from the Publisher Dashboard</li>
                  <li><code className="bg-gray-200 px-1 rounded">[USER_ID]</code> - The unique identifier of the user viewing the offerwall</li>
                </ul>
              </div>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-8">Optional Parameters</h3>
              <p className="text-muted-foreground mb-3">
                You can pass additional parameters to customize the offerwall experience:
              </p>
              <CodeBlock 
                id="optional-params"
                code={`https://offerzoro.com/offerwall/[API_KEY]/[USER_ID]?subid=[SUBID]&country=[COUNTRY]`}
              />

              <div className="bg-[#1C1442]/[0.05] rounded-lg p-4 mt-4">
                <ul className="space-y-2 text-sm">
                  <li><code className="bg-gray-200 px-1 rounded">subid</code> - Custom tracking parameter for your analytics</li>
                  <li><code className="bg-gray-200 px-1 rounded">country</code> - Filter offers by country (ISO 3166-1 alpha-2)</li>
                </ul>
              </div>
            </section>

            {/* API Reference */}
            <section id="api-reference" className="mb-12"><div className="mb-6 rounded-2xl bg-ink p-6 text-white shadow-xl portal-glow"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-300">Publisher API reference</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">Integrate, observe, and troubleshoot every event</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">All endpoints use your publisher credentials. Keep API keys server-side, validate status codes, and treat transaction IDs as idempotency keys.</p></div><div className="space-y-4"><div className="rounded-xl border border-[#1C1442]/[0.07] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">GET</span><code className="font-mono text-sm text-ink">/api/offerwall/offers</code><span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">200 · 401 · 500</span></div><p className="mt-2 text-sm text-[#6B6589]">Returns available offers for a publisher placement.</p><CodeBlock id="api-offers" code={`fetch("/api/offerwall/offers?apiKey=YOUR_API_KEY")\n  .then((response) => response.json())`} /></div><div className="rounded-xl border border-[#1C1442]/[0.07] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">GET</span><code className="font-mono text-sm text-ink">/api/publisher/stats</code><span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">200 · 401 · 500</span></div><p className="mt-2 text-sm text-[#6B6589]">Returns clicks, conversions, earnings, approval rate, and date-range performance.</p><CodeBlock id="api-stats" code={`GET /api/publisher/stats?startDate=2026-01-01&endDate=2026-01-31&status=approved&country=US`} /></div><div className="rounded-xl border border-[#1C1442]/[0.07] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">GET</span><code className="font-mono text-sm text-ink">/api/publisher/payment-data</code><span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">200 · 401 · 500</span></div><p className="mt-2 text-sm text-[#6B6589]">Returns balances, payout schedule, payment methods, and payment history.</p></div><div className="rounded-xl border border-brand-200 bg-brand-50 p-5"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-brand-700 px-2 py-1 text-xs font-semibold text-white">POST</span><code className="font-mono text-sm text-ink">/api/track/postback</code><span className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-brand-700">200 · 400 · 409 · 500</span></div><p className="mt-2 text-sm text-brand-950/70">Receives conversion events and records postback delivery. Use transaction_id to prevent duplicate credits.</p><CodeBlock id="api-postback" code={`POST /api/track/postback\nContent-Type: application/json\n\n{\n  "transaction_id": "txn_123",\n  "click_id": "click_456",\n  "payout": 4.25,\n  "status": "approved",\n  "signature": "HMAC_SIGNATURE"\n}`} /></div><div className="rounded-xl border border-[#1C1442]/[0.07] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">GET</span><code className="font-mono text-sm text-ink">/api/track/click</code><span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">302 · 400 · 404</span></div><p className="mt-2 text-sm text-[#6B6589]">Creates a click record and redirects the visitor to the configured offer destination.</p></div><div className="rounded-xl border border-[#1C1442]/[0.07] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">GET</span><code className="font-mono text-sm text-ink">/api/publisher/payment-data</code><span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">200 · 401 · 500</span></div><p className="mt-2 text-sm text-[#6B6589]">Use this endpoint to populate your payment center and verify payout readiness.</p></div></div></section>

            {/* Postback Setup */}
            <section id="postback" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Postback Setup</h2>
              <p className="text-muted-foreground mb-6">
                Configure your server-to-server postback URL to receive conversion notifications and reward your users automatically.
              </p>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3">Postback URL Format</h3>
              <p className="text-muted-foreground mb-3">
                We will send a GET request to your postback URL with the following parameters:
              </p>
              <CodeBlock 
                id="postback-url"
                code={`https://yoursite.com/postback?user_id={user_id}&click_id={publisher_click_id}&payout={payout}&offer_id={offer_id}&transaction_id={transaction_id}&signature={signature}`}
              />

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-8">Available Macros</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border rounded-lg overflow-hidden">
                  <thead className="bg-[#1C1442]/[0.05]">
                    <tr>
                      <th className="text-left p-3 font-semibold">Macro</th>
                      <th className="text-left p-3 font-semibold">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{user_id}'}</code></td>
                      <td className="p-3">The user ID you passed in the offerwall URL</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{publisher_click_id}'}</code></td>
                      <td className="p-3">Your original click ID passed on the tracking link, echoed back for reconciliation</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{payout}'}</code></td>
                      <td className="p-3">The payout amount for this conversion</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{offer_id}'}</code></td>
                      <td className="p-3">The unique offer identifier</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{offer_name}'}</code></td>
                      <td className="p-3">The name of the completed offer</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{transaction_id}'}</code></td>
                      <td className="p-3">Unique transaction ID for this conversion</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{subid}'}</code></td>
                      <td className="p-3">Your custom subid if provided</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{signature}'}</code></td>
                      <td className="p-3">HMAC signature for security verification</td>
                    </tr>
                    <tr>
                      <td className="p-3"><code className="bg-[#1C1442]/[0.05] px-1 rounded">{'{ip}'}</code></td>
                      <td className="p-3">User&apos;s IP address</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-8">Response Codes</h3>
              <p className="text-muted-foreground mb-3">
                Your server should respond with one of the following:
              </p>
              <ul className="space-y-2 text-sm">
                <li><code className="bg-green-100 text-green-800 px-2 py-1 rounded">200 OK</code> - Conversion processed successfully</li>
                <li><code className="bg-red-100 text-red-800 px-2 py-1 rounded">400 Bad Request</code> - Invalid parameters</li>
                <li><code className="bg-red-100 text-red-800 px-2 py-1 rounded">409 Conflict</code> - Duplicate transaction</li>
              </ul>
            </section>

            <section className="mb-12 rounded-2xl border border-[#1C1442]/[0.07] bg-white p-6 shadow-sm"><h2 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">API status and delivery rules</h2><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-lg bg-emerald-50 p-4"><p className="font-semibold text-emerald-800">200 / 302</p><p className="mt-1 text-sm text-emerald-900/70">Request accepted or click redirect completed.</p></div><div className="rounded-lg bg-amber-50 p-4"><p className="font-semibold text-amber-800">400 / 401 / 404</p><p className="mt-1 text-sm text-amber-900/70">Validate parameters, credentials, endpoint, and placement state.</p></div><div className="rounded-lg bg-red-50 p-4"><p className="font-semibold text-red-800">409</p><p className="mt-1 text-sm text-red-900/70">Duplicate transaction. Do not credit the user twice.</p></div><div className="rounded-lg bg-[#1C1442]/[0.05] p-4"><p className="font-semibold text-slate-800">500</p><p className="mt-1 text-sm text-[#6B6589]">Retry with exponential backoff and inspect the response log.</p></div></div><div className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm text-brand-950"><strong>Postback troubleshooting:</strong> confirm HTTPS, verify the signature, preserve transaction IDs, return a 2xx response quickly, and review the dedicated Publisher Postbacks workspace for the resolved URL and response details.</div></section>

            {/* Security */}
            <section id="security" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Security</h2>
              <p className="text-muted-foreground mb-6">
                Verify postback authenticity using the signature parameter to prevent fraud.
              </p>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3">Signature Verification</h3>
              <p className="text-muted-foreground mb-3">
                The signature is generated using HMAC-SHA256 with your Secret Key:
              </p>
              <CodeBlock 
                id="signature-verify"
                code={`// PHP Example
$secret_key = "YOUR_SECRET_KEY";
$string_to_sign = $user_id . $payout . $transaction_id;
$expected_signature = hash_hmac('sha256', $string_to_sign, $secret_key);

if ($signature === $expected_signature) {
    // Valid postback - process the conversion
} else {
    // Invalid signature - reject the request
}`}
              />

              <CodeBlock 
                id="signature-verify-node"
                code={`// Node.js Example
const crypto = require('crypto');

const secretKey = "YOUR_SECRET_KEY";
const stringToSign = user_id + payout + transaction_id;
const expectedSignature = crypto
  .createHmac('sha256', secretKey)
  .update(stringToSign)
  .digest('hex');

if (signature === expectedSignature) {
  // Valid postback - process the conversion
} else {
  // Invalid signature - reject the request
}`}
              />

              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mt-6">
                <p className="text-red-800">
                  <strong>Important:</strong> Always verify the signature before crediting users. Never expose your Secret Key in client-side code.
                </p>
              </div>
            </section>

            {/* FAQ */}
            <section id="faq" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Frequently Asked Questions</h2>
              
              <div className="space-y-4">
                <div className="border rounded-lg p-4">
                  <h4 className="font-semibold mb-2">How long does placement approval take?</h4>
                  <p className="text-muted-foreground text-sm">
                    Placement approval typically takes up to 24 hours. You will receive an email notification once your placement is approved.
                  </p>
                </div>
                <div className="border rounded-lg p-4">
                  <h4 className="font-semibold mb-2">What is the minimum payout threshold?</h4>
                  <p className="text-muted-foreground text-sm">
                    The minimum payout threshold is $50. Payments are processed on a NET-30 basis.
                  </p>
                </div>
                <div className="border rounded-lg p-4">
                  <h4 className="font-semibold mb-2">Can I use OfferZoro on mobile apps?</h4>
                  <p className="text-muted-foreground text-sm">
                    Yes! You can integrate our offerwall into iOS and Android apps using a WebView component with the same iframe/URL integration method.
                  </p>
                </div>
                <div className="border rounded-lg p-4">
                  <h4 className="font-semibold mb-2">How do I test the integration?</h4>
                  <p className="text-muted-foreground text-sm">
                    Enable &quot;Test Mode&quot; in your placement settings to receive test postbacks without real conversions.
                  </p>
                </div>
              </div>
            </section>

            {/* Need Help */}
            <section className="bg-brand-50 border border-brand-200 rounded-lg p-6">
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-2">Need Help?</h3>
              <p className="text-muted-foreground mb-4">
                If you have any questions or need assistance with integration, our support team is here to help.
              </p>
              <Link href="mailto:support@offerzoro.com">
                <Button className="bg-brand-500 hover:bg-brand-600">
                  Contact Support
                </Button>
              </Link>
            </section>
          </main>
        </div>
      </div>
    </div>
  )
}
