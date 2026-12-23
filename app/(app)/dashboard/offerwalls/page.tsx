import Link from "next/link"
import { AlertTriangle, Ban, Clock, Coins, LayoutGrid, MousePointerClick, Sparkles, Target, Zap } from "lucide-react"
import { getWallRules } from "@/lib/ops/wall-rules"
import { can, getAdminIdentity } from "@/lib/ops/access"
import { PageHeader } from "@/components/layout/page-header"
import { StatTile } from "@/components/shared/ui-kit"
import { OfferwallGlobalSettings } from "@/components/offerwall-admin/offerwall-global-settings"
import { OfferwallNav } from "@/components/offerwall-admin/offerwall-nav"
import { WallsList } from "@/components/offerwall-admin/walls-list"
import { getOfferwallGlobalSettings } from "@/app/actions/admin-offerwall"
import { getOfferwallsOverview } from "@/app/actions/offerwall-console"

export const dynamic = "force-dynamic"

export default async function OfferwallsPage() {
  const [overview, globalSettings, rules, me] = await Promise.all([getOfferwallsOverview(), getOfferwallGlobalSettings(), getWallRules(), getAdminIdentity()])
  const canManage = !!me && can(me.team, "offers.manage")
  const t = overview.totals
  const cr = t.clicks30 ? (t.conversions30 / t.clicks30) * 100 : 0

  const chips = [
    ...(t.pendingReview > 0
      ? [{ href: "/dashboard/offerwalls", icon: Clock, label: `${t.pendingReview} wall${t.pendingReview === 1 ? "" : "s"} waiting for review`, warn: true }]
      : []),
    { href: "/dashboard/offerwalls/offers", icon: Zap, label: `${overview.boostsRunning} boost${overview.boostsRunning === 1 ? "" : "s"} running`, warn: false },
    { href: "/dashboard/offerwalls/offers", icon: Sparkles, label: `${overview.rules} offer rule${overview.rules === 1 ? "" : "s"}`, warn: false },
    { href: "/dashboard/offerwalls/users", icon: Ban, label: `${overview.blocks} blocked user${overview.blocks === 1 ? "" : "s"} or IP${overview.blocks === 1 ? "" : "s"}`, warn: false },
    {
      href: "/dashboard/offerwalls/postbacks",
      icon: AlertTriangle,
      label: `${t.failedPostbacks7d} failed reward postback${t.failedPostbacks7d === 1 ? "" : "s"} (7 days)`,
      warn: t.failedPostbacks7d > 0,
    },
  ]

  return (
    <div className="portal-enter space-y-5">
      <PageHeader
        eyebrow="Publishers"
        icon={LayoutGrid}
        title="Offerwalls"
        description="Every publisher's wall: how it performs, who uses it, which offers it shows and whether rewards reach the publisher."
      />
      <OfferwallNav active="walls" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={LayoutGrid} label="Live walls" value={t.live.toLocaleString("en-US")} hint={`${t.total} in total`} highlight />
        <StatTile icon={MousePointerClick} tone="sky" label="Clicks, 30 days" value={t.clicks30.toLocaleString("en-US")} hint={`${t.users30.toLocaleString("en-US")} users`} />
        <StatTile icon={Target} tone="green" label="Conversions, 30 days" value={t.conversions30.toLocaleString("en-US")} hint={`${cr.toFixed(1)}% of clicks`} />
        <StatTile icon={Coins} tone="amber" label="Points to users" value={t.points30.toLocaleString("en-US")} hint="Last 30 days" />
      </div>

      <div className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className={`pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 ring-inset ${
              c.warn ? "bg-[#FF8A80]/[0.12] text-[#FF8A80] ring-[#FF8A80]/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10 hover:bg-white/[0.03]"
            }`}
          >
            <c.icon className="h-3.5 w-3.5" />
            {c.label}
          </Link>
        ))}
      </div>

      <WallsList walls={overview.walls} canManage={canManage} />

      <OfferwallGlobalSettings initialDefaultPoints={globalSettings.defaultPointsPerDollar} initialRules={rules} canEdit={canManage} />
    </div>
  )
}
