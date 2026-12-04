"use client"

import { ArrowUpRight, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PublisherHeroBannerProps {
  todayEarnings: number
  percentChange: number
  lastRefresh?: Date
  onRefresh?: () => void
}

export function PublisherHeroBanner({
  todayEarnings,
  percentChange,
  lastRefresh,
  onRefresh,
}: PublisherHeroBannerProps) {
  const isPositive = percentChange >= 0
  
  return (
    <div className="relative mb-0 overflow-hidden rounded-[28px] bg-ink p-6 text-white shadow-xl sm:p-8 portal-glow"><div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-brand-400/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1">
          <p className="mb-3 text-[15px] font-medium text-[#B9AEFF]">
            Today's earnings
          </p>
          <h1 className="mt-1 text-[52px] font-medium leading-none tracking-[-0.05em] sm:text-[64px]">
            ${todayEarnings.toFixed(2)}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-white/60 sm:text-base">
            Track your campaign performance, revenue, and efficiency metrics in one place.
          </p>
        </div>
        
        <div className="flex flex-row-reverse items-center justify-end gap-3 sm:flex-col sm:items-end">
          <div className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm ${
            isPositive 
              ? 'bg-green-500/20 text-green-200' 
              : 'bg-red-500/20 text-red-200'
          }`}>
            <ArrowUpRight className={`h-4 w-4 ${!isPositive && 'rotate-180'}`} />
            <span className="font-semibold">
              {isPositive ? '+' : ''}{percentChange.toFixed(1)}% vs yesterday
            </span>
          </div>
          
          {lastRefresh && (
            <p className="text-xs text-brand-100">
              Data is {Math.round((Date.now() - lastRefresh.getTime()) / 1000)}s old
            </p>
          )}
          
          {onRefresh && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onRefresh}
              className="text-brand-100 hover:text-white hover:bg-brand-400/30"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
