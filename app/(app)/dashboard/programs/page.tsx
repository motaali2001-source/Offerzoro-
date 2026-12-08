import Link from "next/link"
import { Coins, Trophy, UserPlus, Users } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { StatGrid, StatTile } from "@/components/shared/ui-kit"
import { LevelsEditor, LevelsStats, ReferralSettings, ReferralsTable } from "@/components/admin/programs-manager"
import { getProgramsOverview } from "@/app/actions/programs-admin"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"

const TABS = [
  { id: "levels", label: "Levels" },
  { id: "referrals", label: "Referrals" },
] as const

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams
  const tab = raw === "referrals" ? "referrals" : "levels"
  const data = await getProgramsOverview()
  const atLevel = data.perLevel.slice(1).reduce((s, l) => s + l.publishers, 0)

  return (
    <div className="portal-enter space-y-6">
      <PageHeader
        eyebrow="Publishers"
        icon={Trophy}
        title="Levels & referrals"
        description="The programs that keep publishers growing: bonuses for earning more, and rewards for bringing in other publishers. Publishers see them under Rewards."
      />

      <StatGrid>
        <StatTile icon={Trophy} label="Publishers above the first level" value={atLevel.toLocaleString("en-US")} hint={data.levels.enabled ? "Levels are on" : "Levels are off"} />
        <StatTile icon={Coins} tone="green" label="Level bonuses this month" value={formatMoney(data.bonusThisMonth)} hint={`${formatMoney(data.bonusLastMonth)} last month`} />
        <StatTile icon={UserPlus} tone="sky" label="Referral sign-ups this month" value={data.referralTotals.thisMonth.toLocaleString("en-US")} hint={`${data.referralTotals.total} in total · ${data.referralTotals.visits30} link visits in 30 days`} />
        <StatTile icon={Users} tone="amber" label="Paid to referrers this month" value={formatMoney(data.referralTotals.earnedThisMonth)} hint={`${formatMoney(data.referralTotals.earnedAll)} all time`} />
      </StatGrid>

      <div className="flex w-fit gap-1 rounded-full bg-[#0F1222]/[0.055] p-1" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "levels" ? "/dashboard/programs" : `/dashboard/programs?tab=${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            className={cn("rounded-full px-4 py-2 text-[13.5px] font-semibold", tab === t.id ? "bg-white text-[#0F1222] shadow-[0_1px_2px_rgba(28,20,66,0.08)]" : "text-[#0F1222]/55 hover:text-[#0F1222]")}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "levels" ? (
        <>
          <LevelsEditor data={data} />
          <LevelsStats data={data} />
        </>
      ) : (
        <>
          <ReferralSettings data={data} />
          <ReferralsTable data={data} />
        </>
      )}
    </div>
  )
}
