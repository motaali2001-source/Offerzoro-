import { KeyRound } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { isAuthority, listLicenses } from "@/lib/license/authority"
import { LicensesManager } from "@/components/admin/licenses-manager"

export const dynamic = "force-dynamic"

export default async function LicensesPage() {
  const authority = isAuthority()

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Seller"
        icon={KeyRound}
        title="Licenses"
        description="Issue single-use license keys, see which have been used, and revoke or reset them."
      />
      {authority ? (
        <LicensesManager initial={await listLicenses()} />
      ) : (
        <div className="rounded-2xl bg-[#0C0C12] p-6 ring-1 ring-white/[0.09]">
          <h2 className="text-[15px] font-semibold text-[#ECEBF5]">This instance isn&apos;t a license authority</h2>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-[#A3A1B5]">
            License control runs on your own master instance — the one that holds your private signing key. To turn this
            instance into the authority, set the <code className="rounded bg-white/10 px-1.5 py-0.5 text-[12.5px] text-[#B9A9FF]">LICENSE_PRIVATE_KEY</code>{" "}
            environment variable to your private key (base64) and restart. Customer installs then activate against this
            instance&apos;s <code className="rounded bg-white/10 px-1.5 py-0.5 text-[12.5px] text-[#B9A9FF]">/api/activate</code> endpoint
            (point their build at it with <code className="rounded bg-white/10 px-1.5 py-0.5 text-[12.5px] text-[#B9A9FF]">LICENSE_SERVER_URL</code>).
          </p>
          <p className="mt-3 text-[12.5px] text-[#8A889C]">Keep the private key secret — never put it in a build you ship to customers.</p>
        </div>
      )}
    </div>
  )
}
