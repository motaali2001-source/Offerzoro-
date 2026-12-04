import { LegalShell } from "@/components/home/legal-shell"

export const metadata = {
  title: "Privacy Policy | OfferZoro",
  description: "Privacy policy for OfferZoro's offerwall platform",
  alternates: { canonical: "/privacy" },
}

export default function PrivacyPage() {
  return (
    <LegalShell eyebrow="Legal" title="Privacy Policy" subtitle={<>Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</>}>
      <div className="legal-prose rounded-[28px] bg-white p-6 ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_30px_80px_-50px_rgba(11,10,31,0.35)] sm:p-10">

          <div className="prose prose-gray max-w-none">
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              OfferZoro Technology Private Limited (&quot;Company&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) is committed to 
              protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard 
              your information when you use our offerwall platform and services.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">1. Information We Collect</h2>
            
            <h3 className="text-lg font-medium text-gray-800 mt-6 mb-3">1.1 Information You Provide</h3>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-4">
              <li><strong>Account Information:</strong> Name, email address, password, company name, website URL</li>
              <li><strong>Payment Information:</strong> PayPal email, bank account details, cryptocurrency wallet addresses</li>
              <li><strong>Communication:</strong> Messages, support tickets, and correspondence with our team</li>
            </ul>

            <h3 className="text-lg font-medium text-gray-800 mt-6 mb-3">1.2 Information Collected Automatically</h3>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li><strong>Device Information:</strong> IP address, browser type, operating system, device identifiers</li>
              <li><strong>Usage Data:</strong> Pages visited, features used, click patterns, timestamps</li>
              <li><strong>Tracking Data:</strong> Conversion data, offer completions, postback information</li>
              <li><strong>Cookies:</strong> Session cookies, preference cookies, analytics cookies</li>
            </ul>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">2. How We Use Your Information</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-4">We use the collected information for:</p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li>Providing and maintaining our platform services</li>
              <li>Processing payments and revenue reconciliation</li>
              <li>Detecting and preventing fraudulent activity</li>
              <li>Analyzing platform usage and improving our services</li>
              <li>Communicating with you about your account and updates</li>
              <li>Complying with legal obligations</li>
            </ul>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">3. Fraud Detection & Prevention</h2>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mb-6">
              <p className="text-[#6B6A80] leading-relaxed mb-4">
                To protect our platform and partners, we collect and analyze data for fraud detection purposes. This includes:
              </p>
              <ul className="list-disc pl-6 text-[#6B6A80] space-y-2">
                <li>IP address analysis to detect VPN/proxy usage</li>
                <li>Device fingerprinting to identify suspicious patterns</li>
                <li>Behavioral analysis to detect automated or bot traffic</li>
                <li>Cross-referencing data with known fraud databases</li>
                <li>Monitoring conversion patterns for anomalies</li>
              </ul>
              <p className="text-[#6B6A80] leading-relaxed mt-4">
                <strong>Fraudulent activity will be flagged and accounts will be disabled.</strong> We retain 
                fraud-related data to prevent repeat offenders from creating new accounts.
              </p>
            </div>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">4. Data Sharing & Disclosure</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-4">We may share your information with:</p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li><strong>Advertisers:</strong> Aggregated performance data (not personally identifiable information)</li>
              <li><strong>Payment Processors:</strong> To facilitate payments (PayPal, banks, crypto exchanges)</li>
              <li><strong>Service Providers:</strong> Hosting, analytics, and fraud detection services</li>
              <li><strong>Legal Authorities:</strong> When required by law or to protect our rights</li>
            </ul>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              We do not sell your personal information to third parties.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">5. Data Retention</h2>
            <div className="bg-[#F7F6FC] rounded-lg p-6 mb-6">
              <ul className="list-disc pl-6 text-[#6B6A80] space-y-2">
                <li><strong>Active Accounts:</strong> Data retained while account is active</li>
                <li><strong>Closed Accounts:</strong> Data retained for 3 years for legal and tax purposes</li>
                <li><strong>Payment Records:</strong> Retained for 7 years as required by financial regulations</li>
                <li><strong>Fraud Records:</strong> Retained indefinitely to prevent repeat fraud</li>
                <li><strong>Analytics Data:</strong> Aggregated data retained indefinitely; raw data for 2 years</li>
              </ul>
            </div>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">6. Your Rights</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-4">Depending on your location, you may have the right to:</p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li>Access the personal information we hold about you</li>
              <li>Request correction of inaccurate information</li>
              <li>Request deletion of your data (subject to legal retention requirements)</li>
              <li>Object to processing of your data</li>
              <li>Data portability - receive your data in a structured format</li>
              <li>Withdraw consent for optional data processing</li>
            </ul>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              To exercise these rights, contact us at privacy@offerzoro.com.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">7. Cookies & Tracking</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-4">We use the following types of cookies:</p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li><strong>Essential Cookies:</strong> Required for platform functionality and authentication</li>
              <li><strong>Analytics Cookies:</strong> Help us understand how users interact with our platform</li>
              <li><strong>Tracking Cookies:</strong> Used to track conversions and attribute revenue</li>
            </ul>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              You can manage cookie preferences through your browser settings. Note that disabling essential 
              cookies may affect platform functionality.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">8. Data Security</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              We implement industry-standard security measures to protect your data, including:
            </p>
            <ul className="list-disc pl-6 text-[#6B6A80] space-y-2 mb-6">
              <li>SSL/TLS encryption for all data transmission</li>
              <li>Encrypted storage for sensitive information</li>
              <li>Regular security audits and vulnerability assessments</li>
              <li>Access controls and authentication requirements</li>
              <li>Secure data centers with physical security measures</li>
            </ul>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">9. International Data Transfers</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              Your data may be transferred to and processed in countries other than your own. We ensure 
              appropriate safeguards are in place for such transfers, including standard contractual clauses 
              and compliance with applicable data protection laws.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">10. Children&apos;s Privacy</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              Our platform is not intended for users under 18 years of age. We do not knowingly collect 
              personal information from children. If we become aware that we have collected data from a 
              child, we will take steps to delete it.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">11. Changes to This Policy</h2>
            <p className="text-[#6B6A80] leading-relaxed mb-6">
              We may update this Privacy Policy from time to time. We will notify you of any material 
              changes by email or through a notice on our platform. Your continued use of our services 
              after such notification constitutes acceptance of the updated policy.
            </p>

            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B0A1F] mt-8 mb-4">12. Contact Us</h2>
            <p className="text-[#6B6A80] leading-relaxed">
              If you have any questions about this Privacy Policy or our data practices, please contact us:
            </p>
            <div className="bg-[#F7F6FC] rounded-lg p-4 mt-4">
              <p className="text-[#0B0A1F]/80 font-medium">OfferZoro Technology Private Limited</p>
              <p className="text-[#6B6A80]">Email: privacy@offerzoro.com</p>
              <p className="text-[#6B6A80]">For legal inquiries: legal@offerzoro.com</p>
            </div>

            <div className="mt-8 pt-6 border-t border-[#0B0A1F]/[0.07]">
              <p className="text-sm text-[#6B6A80]">
                By using OfferZoro&apos;s services, you acknowledge that you have read and understood this 
                Privacy Policy and agree to the collection and use of your information as described herein.
              </p>
            </div>
          </div>
      </div>
    </LegalShell>
  )
}
