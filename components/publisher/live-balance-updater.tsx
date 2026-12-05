"use client"

import { useEffect, useState } from "react"
import { Clock, Wallet, DollarSign } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

interface BalanceData {
  pendingBalance: number
  approvedBalance: number
  totalEarnings: number
}

interface LiveBalanceUpdaterProps {
  initialBalance: BalanceData
}

export function LiveBalanceUpdater({ initialBalance }: LiveBalanceUpdaterProps) {
  const [balance, setBalance] = useState(initialBalance)

  useEffect(() => {
    const handleStatsUpdate = (event: CustomEvent) => {
      const newStats = event.detail
      if (newStats && typeof newStats.pendingBalance === "number") {
        setBalance({
          pendingBalance: newStats.pendingBalance || 0,
          approvedBalance: newStats.approvedBalance || 0,
          totalEarnings: newStats.totalEarnings || 0,
        })
      }
    }

    window.addEventListener("statsUpdated", handleStatsUpdate as EventListener)
    return () => {
      window.removeEventListener("statsUpdated", handleStatsUpdate as EventListener)
    }
  }, [])

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {/* Pending Balance */}
      <Card className="border-0 shadow-md bg-gradient-to-br from-oz-brand-soft to-oz-brand-soft-2 dark:from-brand-950/30 dark:to-brand-900/30">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-oz-brand-ink dark:text-brand-400">Pending</p>
            <Clock className="h-4 w-4 text-oz-brand-text" />
          </div>
          <p className="text-3xl font-bold text-oz-brand-ink dark:text-brand-400">${(balance?.pendingBalance || 0).toFixed(2)}</p>
          <p className="text-xs text-oz-brand-text/70 dark:text-brand-500/70 mt-1">Awaiting approval</p>
        </CardContent>
      </Card>

      {/* Approved Balance */}
      <Card className="border-0 shadow-lg bg-gradient-to-br from-brand-500 to-brand-600 dark:from-brand-600 dark:to-brand-700">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-white">Approved</p>
            <Wallet className="h-4 w-4 text-brand-100" />
          </div>
          <p className="text-3xl font-bold text-white">${(balance?.approvedBalance || 0).toFixed(2)}</p>
          {(balance?.approvedBalance || 0) >= 50 ? (
            <div className="mt-2">
              <button className="text-xs font-semibold text-brand-100 hover:text-white transition-colors">
                Request Payout
              </button>
            </div>
          ) : (
            <p className="text-xs text-brand-100/70 mt-1">Min $50 to withdraw</p>
          )}
        </CardContent>
      </Card>

      {/* Total Earned */}
      <Card className="border-0 shadow-md bg-gradient-to-br from-oz-brand-soft to-oz-brand-soft-2 dark:from-brand-900/40 dark:to-brand-950/30">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-oz-brand-ink dark:text-brand-400">Total Earned</p>
            <DollarSign className="h-4 w-4 text-oz-brand-text" />
          </div>
          <p className="text-3xl font-bold text-oz-brand-ink dark:text-brand-400">${(balance?.totalEarnings || 0).toFixed(2)}</p>
          <p className="text-xs text-oz-brand-text/70 dark:text-brand-500/70 mt-1">Lifetime earnings</p>
        </CardContent>
      </Card>
    </div>
  )
}
