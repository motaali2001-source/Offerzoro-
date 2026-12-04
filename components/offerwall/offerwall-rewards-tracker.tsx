'use client'

import { LocalTime } from "@/components/shared/local-time"
import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { Clock, CheckCircle2, AlertCircle, Zap, Trophy } from 'lucide-react'

interface Reward {
  id: number
  offerId: number
  status: 'clicked' | 'converted' | 'rejected'
  pointsAwarded: number
  createdAt: Date
  convertedAt: Date | null
  offerName: string
  offerImage: string | null
}

interface RewardsTrackerProps {
  apiKey: string
  userId: string
  currency: string
  accentColor: string
}

export function OfferwallRewardsTracker({
  apiKey,
  userId,
  currency,
  accentColor,
}: RewardsTrackerProps) {
  const [rewards, setRewards] = useState<Reward[]>([])
  const [stats, setStats] = useState({
    totalPoints: 0,
    pendingOffers: 0,
    completedOffers: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchRewards() {
      try {
        const res = await fetch(
          `/api/offerwall/rewards?api_key=${apiKey}&user_id=${userId}`
        )
        const data = await res.json()

        if (!data.error) {
          setRewards(data.rewards || [])
          setStats({
            totalPoints: data.totalPoints || 0,
            pendingOffers: data.pendingOffers || 0,
            completedOffers: data.completedOffers || 0,
          })
        }
      } catch (error) {
        console.error('Failed to fetch rewards:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchRewards()
    // Check for new rewards every 20 seconds while the wall is on screen, and
    // right away when the user comes back to it. Nothing runs in a hidden tab.
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") fetchRewards()
    }, 20000)
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchRewards()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [apiKey, userId])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'converted':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />
      case 'clicked':
        return <Clock className="w-5 h-5 text-amber-500" />
      case 'rejected':
        return <AlertCircle className="w-5 h-5 text-red-500" />
      default:
        return <AlertCircle className="w-5 h-5 text-gray-500" />
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'converted':
        return 'Approved'
      case 'clicked':
        return 'Pending'
      case 'rejected':
        return 'Rejected'
      default:
        return 'Unknown'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'converted':
        return 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800'
      case 'clicked':
        return 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
      case 'rejected':
        return 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800'
      default:
        return 'bg-gray-50 dark:bg-gray-950/30 border-gray-200 dark:border-gray-800'
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-gray-500">Loading rewards...</div>
      </div>
    )
  }

  return (
    <div className="w-full space-y-4">
      {/* Stats Header */}
      <div className="grid grid-cols-3 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-lg border bg-white dark:bg-gray-950 text-center"
        >
          <div className="text-2xl font-bold" style={{ color: accentColor }}>
            {stats.totalPoints}
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
            Total {currency}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-4 rounded-lg border bg-white dark:bg-gray-950 text-center"
        >
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {stats.completedOffers}
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
            Approved
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="p-4 rounded-lg border bg-white dark:bg-gray-950 text-center"
        >
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {stats.pendingOffers}
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
            Pending
          </div>
        </motion.div>
      </div>

      {/* Rewards List */}
      <div className="space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Trophy className="w-4 h-4" />
          Reward History
        </h3>

        {rewards.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Zap className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No rewards yet. Complete offers to earn!</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            <AnimatePresence>
              {rewards.map((reward, idx) => (
                <motion.div
                  key={reward.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: idx * 0.05 }}
                  className={`p-3 rounded-lg border flex items-center gap-3 transition-all ${getStatusColor(
                    reward.status
                  )}`}
                >
                  {/* Offer Image */}
                  {reward.offerImage ? (
                    <div className="w-12 h-12 rounded flex-shrink-0 overflow-hidden bg-gray-200 dark:bg-gray-800">
                      <Image
                        src={reward.offerImage}
                        alt={reward.offerName}
                        width={48}
                        height={48}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded flex-shrink-0 flex items-center justify-center bg-gray-200 dark:bg-gray-800">
                      <Zap className="w-6 h-6 text-gray-400" />
                    </div>
                  )}

                  {/* Reward Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">
                      {reward.offerName}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className="text-xs font-semibold"
                        style={{ color: accentColor }}
                      >
                        +{reward.pointsAwarded} {currency}
                      </span>
                      <span className="text-xs text-gray-500">
                        <LocalTime value={reward.createdAt} />
                      </span>
                    </div>
                  </div>

                  {/* Status */}
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    {getStatusIcon(reward.status)}
                    <span className="text-xs font-medium">
                      {getStatusLabel(reward.status)}
                    </span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Info Box */}
      {stats.pendingOffers > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
        >
          <p className="text-xs text-blue-900 dark:text-blue-200">
            ℹ️ You have{' '}
            <span className="font-semibold">{stats.pendingOffers}</span> pending{' '}
            {stats.pendingOffers === 1 ? 'reward' : 'rewards'}. These will be
            approved within 24-48 hours.
          </p>
        </motion.div>
      )}
    </div>
  )
}
