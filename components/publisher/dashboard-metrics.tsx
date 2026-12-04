"use client"

import { useEffect, useState } from "react"
import { MousePointerClick, DollarSign, TrendingUp, Target } from "lucide-react"
import { PublisherMetricCard } from "@/components/publisher/publisher-metric-card"

interface PeriodStats {
  today: number
  yesterday: number
  last30Days: number
}

interface Metrics {
  clicks: PeriodStats
  conversions: PeriodStats
  earnings: PeriodStats
  daily: Array<{ day: string; clicks: number; conversions: number; earnings: number }>
}

interface DashboardMetricsProps {
  initialStats: {
    totalClicks: number
    totalConversions: number
    totalEarnings: number
    metrics?: Metrics
  }
}

const EMPTY_PERIOD: PeriodStats = { today: 0, yesterday: 0, last30Days: 0 }
const round2 = (value: number) => Math.round(value * 100) / 100
const percentChange = (today: number, yesterday: number) =>
  yesterday > 0 ? ((today - yesterday) / yesterday) * 100 : 0
const cvr = (conversions: number, clicks: number) => (clicks > 0 ? round2((conversions / clicks) * 100) : 0)

// All figures come from the publisher's real clicks and conversions (see
// lib/metrics.ts). The previous version showed made-up values: "today" was
// always 15% of the all-time total, "yesterday" 12%, "last month" 40%, and the
// sparklines were fixed arrays.
export function DashboardMetrics({ initialStats }: DashboardMetricsProps) {
  const [stats, setStats] = useState(initialStats)

  useEffect(() => {
    const handleStatsUpdate = (event: CustomEvent) => {
      const newStats = event.detail
      if (newStats && typeof newStats.totalClicks === "number") {
        setStats((prev) => ({
          totalClicks: newStats.totalClicks || 0,
          totalConversions: newStats.totalConversions || 0,
          totalEarnings: newStats.totalEarnings || 0,
          metrics: newStats.metrics ?? prev.metrics,
        }))
      }
    }

    window.addEventListener("statsUpdated", handleStatsUpdate as EventListener)
    return () => {
      window.removeEventListener("statsUpdated", handleStatsUpdate as EventListener)
    }
  }, [])

  const clicks = stats.metrics?.clicks ?? EMPTY_PERIOD
  const conversions = stats.metrics?.conversions ?? EMPTY_PERIOD
  const earnings = stats.metrics?.earnings ?? EMPTY_PERIOD
  const daily = stats.metrics?.daily ?? []

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <PublisherMetricCard
        title="CLICKS"
        value={(stats?.totalClicks || 0).toLocaleString("en-US")}
        trend={percentChange(clicks.today, clicks.yesterday)}
        color="blue"
        icon={<MousePointerClick className="h-5 w-5" />}
        timeData={{
          today: clicks.today,
          yesterday: clicks.yesterday,
          lastMonth: clicks.last30Days,
        }}
        sparklineData={daily.map((d) => d.clicks)}
      />

      <PublisherMetricCard
        title="Earnings"
        value={`$${(stats?.totalEarnings || 0).toFixed(2)}`}
        trend={percentChange(earnings.today, earnings.yesterday)}
        color="green"
        icon={<DollarSign className="h-5 w-5" />}
        timeData={{
          today: round2(earnings.today),
          yesterday: round2(earnings.yesterday),
          lastMonth: round2(earnings.last30Days),
        }}
        sparklineData={daily.map((d) => d.earnings)}
      />

      <PublisherMetricCard
        title="CONVERSIONS"
        value={(stats?.totalConversions || 0).toLocaleString("en-US")}
        trend={percentChange(conversions.today, conversions.yesterday)}
        color="purple"
        icon={<TrendingUp className="h-5 w-5" />}
        timeData={{
          today: conversions.today,
          yesterday: conversions.yesterday,
          lastMonth: conversions.last30Days,
        }}
        sparklineData={daily.map((d) => d.conversions)}
      />

      <PublisherMetricCard
        title="Conversion rate"
        value={`${(stats?.totalClicks || 0) > 0 ? (((stats?.totalConversions || 0) / (stats?.totalClicks || 0)) * 100).toFixed(2) : '0.00'}%`}
        trend={percentChange(cvr(conversions.today, clicks.today), cvr(conversions.yesterday, clicks.yesterday))}
        color="orange"
        icon={<Target className="h-5 w-5" />}
        timeData={{
          today: cvr(conversions.today, clicks.today),
          yesterday: cvr(conversions.yesterday, clicks.yesterday),
          lastMonth: cvr(conversions.last30Days, clicks.last30Days),
        }}
        sparklineData={daily.map((d) => cvr(d.conversions, d.clicks))}
      />
    </div>
  )
}
