'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Copy, Check, ChevronRight, Book, Code, Webhook, Settings, Shield, HelpCircle, Brackets } from 'lucide-react'
import { SiteHeader } from '@/components/home/site-header'
import { SiteFooter } from '@/components/marketing/site-footer'
import { Button } from '@/components/ui/button'
import { PUBLISHER_MACROS, REWARD_MACROS, type MacroDoc } from '@/lib/postback/macros'

function MacroTable({ rows }: { rows: MacroDoc[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-oz-ink/[0.05]">
          <tr>
            <th className="text-left p-3 font-semibold">Macro</th>
            <th className="text-left p-3 font-semibold">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((m) => (
            <tr key={m.token}>
              <td className="p-3 align-top whitespace-nowrap"><code className="bg-oz-ink/[0.05] px-1 rounded">{m.token}</code></td>
              <td className="p-3">{m.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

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
    <div className="site midnight min-h-screen bg-oz-canvas font-sans text-oz-ink antialiased">
      <SiteHeader />
      <section className="relative isolate overflow-hidden border-b border-oz-line px-5 pb-14 sm:pb-16">
        <div aria-hidden="true" className="grid-fade absolute inset-x-0 top-0 -z-10 h-[420px]" />
        <div className="mx-auto max-w-6xl pt-12 sm:pt-20">
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-oz-brand-text">
            <Book className="h-4 w-4" />
            Publisher docs
          </span>
          <h1 className="mt-4 max-w-[760px] text-balance text-[38px] font-semibold leading-[1.05] tracking-[-0.04em] text-oz-ink sm:text-[54px]">
            Everything you need to go live with OfferZoro
          </h1>
          <p className="mt-4 max-w-[560px] text-[17px] leading-[1.6] text-oz-muted">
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
                Create your offerwall
              </a>
              <a href="#integration" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Code className="h-4 w-4" />
                Show the offerwall
              </a>
              <a href="#api-reference" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-oz-brand-ink transition-colors hover:bg-oz-brand-soft"><Brackets className="h-4 w-4" /> API Reference</a>
              <a href="#postback" className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-muted transition-colors">
                <Webhook className="h-4 w-4" />
                Postbacks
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
                Welcome to the OfferZoro documentation. Everything here matches how OfferZoro works today: the offerwall link, the public API, both postbacks and their signature.
              </p>
              <div className="bg-oz-brand-soft border border-oz-brand-line rounded-lg p-4 mb-6">
                <p className="text-oz-brand-ink">
                  <strong>Before moving forward:</strong> Ensure you&apos;re registered on OfferZoro. An account is required to use any of our tools.
                </p>
              </div>
              <div className="flex gap-4">
                <Link href="/sign-up">
                  <Button>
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
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Create your offerwall</h2>
              <p className="text-muted-foreground mb-6">
                Each offerwall (placement) has its own <strong>API key</strong>, reward currency and reward postback URL. Your account also has one{' '}
                <strong>secret key</strong> that signs every postback we send you.
              </p>
              <ol className="space-y-4 mb-6">
                {[
                  ['Sign up or log in', 'Create your publisher account.'],
                  ['Open Publisher → Offerwall', 'Create an offerwall: name, currency name (e.g. Coins), how many coins per $1, and the share of your earning that goes to the user.'],
                  ['Add your reward postback URL', 'Offerwall → Postback. This is how your server learns which user to credit. Your secret key is on the same page.'],
                  ['Go live', 'Copy the link or iframe from Offerwall → Embed. If your account needs a review, the wall goes live as soon as our team approves it.'],
                ].map(([title, body], i) => (
                  <li key={title} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white font-semibold text-sm">{i + 1}</span>
                    <div>
                      <p className="font-medium">{title}</p>
                      <p className="text-sm text-muted-foreground mt-1">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* Website Integration */}
            <section id="integration" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Show the offerwall</h2>
              <p className="text-muted-foreground mb-6">
                Open the wall in a new tab, or embed it in an iframe or a WebView in your app. Pass your own ID for the user so we can tell you whom to reward.
              </p>
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3">Link</h3>
              <CodeBlock id="js-integration" code={`https://offerzoro.com/offerwall/[API_KEY]/[USER_ID]`} />
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-8">iFrame</h3>
              <CodeBlock
                id="iframe-integration"
                language="html"
                code={`<iframe
  src="https://offerzoro.com/offerwall/[API_KEY]/[USER_ID]?sub1=[SUB1]"
  width="100%"
  height="700"
  frameborder="0">
</iframe>`}
              />
              <div className="bg-oz-ink/[0.05] rounded-lg p-4 mt-6">
                <h4 className="font-semibold mb-2">Parameters</h4>
                <ul className="space-y-2 text-sm">
                  <li><code className="bg-oz-soft-3 px-1 rounded">[API_KEY]</code> Your offerwall&apos;s API key (Offerwall → Embed)</li>
                  <li><code className="bg-oz-soft-3 px-1 rounded">[USER_ID]</code> Your user&apos;s ID. It comes back as <code>{'{user_id}'}</code> in the reward postback</li>
                  <li><code className="bg-oz-soft-3 px-1 rounded">sub1</code> … <code className="bg-oz-soft-3 px-1 rounded">sub5</code> Optional values of your own; they come back as <code>{'{sub1}'}</code> … <code>{'{sub5}'}</code> (<code>subid</code> works as sub1)</li>
                  <li><code className="bg-oz-soft-3 px-1 rounded">country</code> Optional 2-letter country, only to preview another country&apos;s offers. We detect the user&apos;s country ourselves</li>
                </ul>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                Each time the wall opens, users are asked which device they are on (the one we detect is preselected), and they can switch from the bar at the top.
                Offers that don&apos;t work on that device are hidden, so users don&apos;t start offers that can&apos;t pay out.
              </p>
            </section>

            {/* API Reference */}
            <section id="api-reference" className="mb-12">
              <div className="mb-6 rounded-2xl bg-ink p-6 text-white shadow-xl portal-glow">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-300">API reference</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight">Build your own wall</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                  These public endpoints take your offerwall&apos;s <code>api_key</code>. Rewards in the answers are already in your currency.
                </p>
              </div>
              <div className="space-y-4">
                {[
                  { path: '/api/offerwall/offers', codes: '200 · 400 · 404', body: "Offers for your wall, for the visitor's country, with the reward in your currency (points) and per step for multi-step offers, plus your wall's settings (config).", example: 'GET https://offerzoro.com/api/offerwall/offers?api_key=YOUR_API_KEY' },
                  { path: '/api/offerwall/balance', codes: '200 · 400 · 404', body: "A user's credited balance (approved conversions) and points still waiting for approval.", example: 'GET https://offerzoro.com/api/offerwall/balance?api_key=YOUR_API_KEY&user_id=USER_ID' },
                  { path: '/api/offerwall/rewards', codes: '200 · 400 · 404', body: "A user's reward history: credited, pending (waiting for approval), reversed, or started but not completed.", example: 'GET https://offerzoro.com/api/offerwall/rewards?api_key=YOUR_API_KEY&user_id=USER_ID' },
                ].map((ep) => (
                  <div key={ep.path} className="rounded-xl border border-oz-ink/[0.07] bg-oz-surface p-5 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-oz-good-soft px-2 py-1 text-xs font-semibold text-oz-good">GET</span>
                      <code className="font-mono text-sm text-ink">{ep.path}</code>
                      <span className="rounded-md bg-oz-brand-soft px-2 py-1 text-xs font-semibold text-oz-brand-ink">{ep.codes}</span>
                    </div>
                    <p className="mt-2 mb-3 text-sm text-oz-muted">{ep.body}</p>
                    <CodeBlock id={`api-${ep.path}`} code={ep.example} />
                  </div>
                ))}
                <div className="rounded-xl border border-oz-ink/[0.07] bg-oz-surface p-5 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-oz-good-soft px-2 py-1 text-xs font-semibold text-oz-good">GET</span>
                    <code className="font-mono text-sm text-ink">/api/track/click</code>
                    <span className="rounded-md bg-oz-brand-soft px-2 py-1 text-xs font-semibold text-oz-brand-ink">302 · 400 · 404</span>
                  </div>
                  <p className="mt-2 mb-3 text-sm text-oz-muted">
                    Tracking link for single offers (Publisher → Offers). Records the click and sends the visitor to the offer. Pass your tracker&apos;s click ID as <code>click_id</code>; it comes back as <code>{'{click_id}'}</code> in your conversion postback.
                  </p>
                  <CodeBlock id="api-click" code={`https://offerzoro.com/api/track/click?aff_id=YOUR_PUBLISHER_ID&offer_id=OFFER_ID&click_id=YOUR_CLICK_ID&sub1=...&sub5=...`} />
                </div>
              </div>
            </section>

            {/* Postback Setup */}
            <section id="postback" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Postbacks</h2>
              <p className="text-muted-foreground mb-6">
                We call your server with a GET request. Put the macros you need anywhere in your URL; we fill every one of them (empty when there is no value) and URL-encode the values.
                Macros work as <code>{'{macro}'}</code> or <code>[macro]</code>.
              </p>

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3">1. Reward postback (offerwalls)</h3>
              <p className="text-muted-foreground mb-3">
                Set it in Publisher → Offerwall → Postback. We send <code>status=confirmed</code> when a conversion is approved: credit <code>{'{user_reward}'}</code> to <code>{'{user_id}'}</code>.
                Conversions that wait for review are sent when they are approved. If a credited conversion is reversed later, we send it again with <code>status=rejected</code>: take that reward back.
                Put <code>{'{status}'}</code>{' '}
                in your URL for this. Without it the second call would look like a new reward, so we don&apos;t send it.
              </p>
              <CodeBlock
                id="postback-url"
                code={`https://yoursite.com/reward?user_id={user_id}&amount={user_reward}&txn={transaction_id}&status={status}&payout={payout}&sig={signature}`}
              />
              <MacroTable rows={REWARD_MACROS} />

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-10">2. Conversion postback (tracking links)</h3>
              <p className="text-muted-foreground mb-3">
                Set it in Publisher → Postbacks. We send it once per approved conversion, e.g. to your tracker. If your URL has no macros and no <code>?</code>, we add the main values as query parameters.
              </p>
              <CodeBlock
                id="postback-url-publisher"
                code={`https://tracker.com/postback?cid={click_id}&payout={payout}&txid={transaction_id}&s1={sub1}`}
              />
              <MacroTable rows={PUBLISHER_MACROS} />

              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3 mt-10">How to answer</h3>
              <ul className="space-y-2 text-sm">
                <li><code className="bg-oz-good-soft text-oz-good px-2 py-1 rounded">2xx</code> Received. Answer 2xx also for a transaction you already handled (don&apos;t credit it twice).</li>
                <li><code className="bg-oz-bad-soft text-oz-bad px-2 py-1 rounded">anything else</code> or no answer within 10 seconds: we try again after 1, 5, 15 and 60 minutes, then 3, 8 and 24 hours.</li>
              </ul>
              <div className="mt-5 rounded-lg border border-oz-brand-line bg-oz-brand-soft p-4 text-sm text-oz-ink">
                <strong>Avoid double credit:</strong> store <code>{'{transaction_id}'}</code> (reward postbacks) or <code>{'{conversion_id}'}</code> and ignore one you have seen with the same status.
                Use <strong>Send test</strong> on either postback page to call your URL with sample values (<code>status=test</code>); a test never creates a conversion.
                Every call we make, with your server&apos;s answer, is listed on those pages.
              </div>
            </section>

            {/* Security */}
            <section id="security" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Security</h2>
              <p className="text-muted-foreground mb-6">
                Add <code>{'{signature}'}</code> to your URL and check it before crediting anyone. Your secret key is on Publisher → Postbacks and Offerwall → Postback (one key for both).
              </p>
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-3">How it is made</h3>
              <p className="text-muted-foreground mb-3">
                <code>signature = HMAC-SHA256(user_id + payout + transaction_id, secret key)</code> as lowercase hex, using the three values exactly as we sent them
                (payout with 4 decimals, e.g. <code>1.2500</code>). For tracking-link conversions <code>user_id</code> is empty.
              </p>
              <CodeBlock
                id="signature-verify"
                code={`// PHP
$secret = "YOUR_SECRET_KEY";
$expected = hash_hmac('sha256', $_GET['user_id'] . $_GET['payout'] . $_GET['txn'], $secret);
if (!hash_equals($expected, $_GET['sig'])) {
    http_response_code(403); // not from OfferZoro
    exit;
}`}
              />
              <div className="mt-4">
                <CodeBlock
                  id="signature-verify-node"
                  code={`// Node.js
const crypto = require("crypto")
const { user_id, payout, txn, sig } = req.query
const expected = crypto.createHmac("sha256", process.env.OFFERZORO_SECRET)
  .update(\`\${user_id}\${payout}\${txn}\`)
  .digest("hex")
if (!sig || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(sig)))) {
  return res.status(403).end()
}`}
                />
              </div>
              <div className="bg-oz-bad-soft border border-oz-bad-line rounded-lg p-4 mt-6">
                <p className="text-oz-bad">
                  <strong>Keep the secret key on your server.</strong> If it leaks, make a new one on the Postbacks page; the old one stops working right away.
                </p>
              </div>
            </section>

            {/* FAQ */}
            <section id="faq" className="mb-12">
              <h2 className="text-[28px] font-semibold tracking-[-0.035em] mb-4">Frequently Asked Questions</h2>
              <div className="space-y-4">
                {[
                  ['When is my user credited?', "When the conversion is approved. Most are approved right away; some wait for a review, and the user sees them as waiting for approval on the wall's My rewards tab until then."],
                  ['How much does the user get?', 'Your earning × the share you give users × your coins per $1 (plus any boost you run). That number is {user_reward}; credit it as it is, it is never dollars.'],
                  ['When do I get paid?', 'Your Payments page shows the minimum for each payment method, the payout schedule and how long new earnings are held before they can be paid.'],
                  ['Can I use OfferZoro in a mobile app?', 'Yes. Open the offerwall link in a WebView or the browser. Offers open in a new tab so app-store links work.'],
                  ['How do I test my integration?', 'Use Send test on the postback page. It calls your URL with sample values and status=test, and shows your server’s answer.'],
                ].map(([q, a]) => (
                  <div key={q} className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">{q}</h4>
                    <p className="text-muted-foreground text-sm">{a}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Need Help */}
            <section className="bg-oz-brand-soft border border-oz-brand-line rounded-lg p-6">
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] mb-2">Need Help?</h3>
              <p className="text-muted-foreground mb-4">
                If you have any questions or need assistance with integration, our support team is here to help.
              </p>
              <Link href="mailto:support@offerzoro.com">
                <Button>
                  Contact Support
                </Button>
              </Link>
            </section>
          </main>
        </div>
      </div>
      <SiteFooter />
    </div>
  )
}
