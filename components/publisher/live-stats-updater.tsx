"use client"

import { useEffect } from "react"
import useSWR from "swr"

interface PublisherStats {
  totalClicks: number
  totalConversions: number
  totalEarnings: number
  totalRevenue: number
  balance: number
  pendingBalance: number
  approvedBalance: number
}

const fetcher = (url: string) => fetch(url).then(r => r.json())

export function LiveStatsUpdater() {
  const { data, isLoading, error } = useSWR<PublisherStats>(
    "/api/publisher/stats",
    fetcher,
    {
      // The page was just rendered with these numbers; the first refresh comes
      // with the interval instead of repeating every query right after load.
      revalidateOnMount: false,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      refreshInterval: 30000, // Refresh every 30 seconds (reduced from 5 to prevent glitchiness)
      dedupingInterval: 10000, // Dedupe requests within 10 seconds
      focusThrottleInterval: 60000, // Don't revalidate on focus more than once per minute
    }
  )

  useEffect(() => {
    if (data) {
      // Only dispatch event if data has actually changed (prevent unnecessary re-renders)
      window.dispatchEvent(
        new CustomEvent("statsUpdated", {
          detail: data,
        })
      )
    }
  }, [data])

  return null
}
