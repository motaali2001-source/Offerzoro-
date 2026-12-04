import { LegalShell } from "@/components/home/legal-shell"

export const metadata = {
  title: "Terms of Service | OfferZoro",
  description: "Terms and conditions for using OfferZoro's offerwall platform",
  alternates: { canonical: "/terms" },
}

export default function TermsPage() {
  return (
    <LegalShell eyebrow="Legal" title="Terms of Service" subtitle={<>Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</>}>
      <div className="legal-prose rounded-[28px] bg-white p-6 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_30px_80px_-50px_rgba(11,10,31,0.35)] sm:p-10">

          <div className="prose prose-gray max-w-none">
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              Welcome to OfferZoro. These Terms of Service (&quot;Terms&quot;) govern your access to and use of the OfferZoro platform, 
              operated by OfferZoro Technology Private Limited (&quot;Company&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;). 
              By accessing or using our services, you agree to be bound by these Terms.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">1. Definitions</h2>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li><strong>&quot;Platform&quot;</strong> refers to the OfferZoro offerwall network and all related services.</li>
              <li><strong>&quot;Publisher&quot;</strong> refers to website or app owners who integrate our offerwall.</li>
              <li><strong>&quot;Advertiser&quot;</strong> refers to businesses promoting offers through our platform.</li>
              <li><strong>&quot;User&quot;</strong> refers to end-users who complete offers through the offerwall.</li>
              <li><strong>&quot;Revenue&quot;</strong> refers to earnings generated through valid offer completions.</li>
            </ul>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">2. Account Registration</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-4">
              To use our services as a Publisher, you must create an account and provide accurate information. 
              You are responsible for maintaining the confidentiality of your account credentials and for all 
              activities that occur under your account.
            </p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li>You must be at least 18 years old to create an account.</li>
              <li>You must provide accurate and complete registration information.</li>
              <li>You are responsible for all activity under your account.</li>
              <li>You must not share your account credentials with third parties.</li>
            </ul>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">3. Payment Terms</h2>
            <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-6 mb-6">
              <h3 className="font-semibold text-[#0B0A1F] mb-3">Net 45 Payment Policy</h3>
              <p className="text-[#6B6A80] leading-relaxed mb-4">
                All publisher payments are processed on a <strong>Net 45 basis</strong>. This means payments for 
                approved revenue earned in a given month will be processed 45 days after the end of that month.
              </p>
              <ul className="list-disc pl-6 text-[#6B6A80] space-y-2">
                <li>Minimum payout threshold: $50 USD (or equivalent)</li>
                <li>Payment methods: PayPal, Bank Transfer, Cryptocurrency</li>
                <li>Revenue below the threshold will roll over to the next payment cycle</li>
                <li>Payment processing may take 3-5 business days after initiation</li>
              </ul>
            </div>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">4. Revenue Reconciliation</h2>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mb-6">
              <h3 className="font-semibold text-[#0B0A1F] mb-3">Right to Reconciliation</h3>
              <p className="text-[#6B6A80] leading-relaxed mb-4">
                OfferZoro Technology Private Limited reserves the <strong>right to reconcile all revenue</strong> before 
                processing payments. This reconciliation process ensures accuracy and protects against fraudulent activity.
              </p>
              <ul className="list-disc pl-6 text-[#6B6A80] space-y-2">
                <li>We may adjust revenue based on advertiser chargebacks or reversals</li>
                <li>Invalid or fraudulent conversions will be deducted from earnings</li>
                <li>Revenue reconciliation occurs during the Net 45 payment period</li>
                <li>Publishers will be notified of any significant adjustments</li>
                <li>We reserve the right to withhold payment pending investigation of suspicious activity</li>
              </ul>
            </div>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">5. Prohibited Activities & Fraud Prevention</h2>
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
              <h3 className="font-semibold text-red-700 mb-3">Fraudulent Activity Policy</h3>
              <p className="text-[#6B6A80] leading-relaxed mb-4">
                <strong>Any fraudulent activity will be flagged and the account will be immediately disabled.</strong> 
                OfferZoro employs advanced fraud detection systems to maintain platform integrity.
              </p>
              <p className="text-[#6B6A80] leading-relaxed mb-4">Prohibited activities include but are not limited to:</p>
              <ul className="list-disc pl-6 text-[#6B6A80] space-y-2">
                <li>Using bots, scripts, or automated tools to generate fake conversions</li>
                <li>Incentivizing users to complete offers through unauthorized means</li>
                <li>Click fraud, impression fraud, or conversion fraud of any kind</li>
                <li>Using VPNs, proxies, or IP masking to manipulate traffic sources</li>
                <li>Creating multiple accounts to circumvent platform rules</li>
                <li>Misrepresenting traffic sources or user demographics</li>
                <li>Manipulating or tampering with tracking parameters</li>
                <li>Colluding with users to generate fraudulent activity</li>
              </ul>
            </div>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              <strong>Consequences of fraud:</strong> Accounts found engaging in fraudulent activity will be 
              immediately suspended. All pending earnings will be forfeited, and we reserve the right to pursue 
              legal action to recover damages. Banned users may not create new accounts.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">6. Platform Usage</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-4">When using our platform, you agree to:</p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li>Comply with all applicable laws and regulations</li>
              <li>Not interfere with the proper functioning of the platform</li>
              <li>Not attempt to reverse engineer or exploit our systems</li>
              <li>Maintain accurate postback URLs and integration settings</li>
              <li>Respond promptly to any compliance inquiries from our team</li>
            </ul>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">7. Intellectual Property</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              All content, trademarks, and intellectual property on the OfferZoro platform are owned by 
              OfferZoro Technology Private Limited. You may not use our branding, logos, or content without 
              prior written permission.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">8. Limitation of Liability</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              To the maximum extent permitted by law, OfferZoro Technology Private Limited shall not be liable 
              for any indirect, incidental, special, consequential, or punitive damages, including loss of 
              profits, data, or business opportunities, arising from your use of our platform.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">9. Termination</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              We reserve the right to suspend or terminate your account at any time, with or without cause, 
              and with or without notice. Upon termination, your right to use the platform will immediately 
              cease. Any pending payments for legitimate, verified revenue will be processed according to 
              our standard payment schedule.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">10. Modifications</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              We may modify these Terms at any time. We will notify users of material changes via email or 
              platform notification. Your continued use of the platform after such modifications constitutes 
              acceptance of the updated Terms.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">11. Governing Law</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              These Terms shall be governed by and construed in accordance with the laws of India. 
              Any disputes arising from these Terms shall be subject to the exclusive jurisdiction of 
              the courts in India.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">12. Contact Us</h2>
            <p className="text-[#6B6A80] leading-relaxed">
              If you have any questions about these Terms, please contact us at:
            </p>
            <div className="bg-[#F7F6FC] rounded-lg p-4 mt-4">
              <p className="text-[#0B0A1F]/80 font-medium">OfferZoro Technology Private Limited</p>
              <p className="text-[#6B6A80]">Email: legal@offerzoro.com</p>
            </div>
          </div>
      </div>
    </LegalShell>
  )
}
