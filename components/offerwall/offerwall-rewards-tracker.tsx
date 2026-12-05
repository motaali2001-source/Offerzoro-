'use client'

import { LocalTime } from "@/components/shared/local-time"
import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { Clock, CheckCircle2, AlertCircle, Zap, Trophy, Info } from 'lucide-react'
import { Coin } from '@/components/fun/coin'
import { cn } from '@/lib/utils'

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

  const STATUS: Record<string, { label: string; chip: string; icon: typeof Clock }> = {
    converted: { label: 'Approved', chip: 'bg-[#DCFBEF] text-[#067A55]', icon: CheckCircle2 },
    clicked: { label: 'Pending', chip: 'bg-[#FFF3C4] text-[#8A5A00]', icon: Clock },
    rejected: { label: 'Rejected', chip: 'bg-[#FFE4EC] text-[#BE123C]', icon: AlertCircle },
  }

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading rewards">
        <div className="grid grid-cols-3 gap-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[92px] rounded-[22px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)]" />
          ))}
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-[76px] rounded-[22px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)]" />
        ))}
      </div>
    )
  }

  const tiles = [
    { label: `Total ${currency}`, value: stats.totalPoints.toLocaleString('en-US'), icon: <Coin className="h-8 w-8" /> },
    {
      label: 'Approved',
      value: stats.completedOffers.toLocaleString('en-US'),
      icon: (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#3BD9A4,#0E9F72)] text-white shadow-[0_2px_0_#0A7A57]">
          <CheckCircle2 className="h-4 w-4" />
        </span>
      ),
    },
    {
      label: 'Pending',
      value: stats.pendingOffers.toLocaleString('en-US'),
      icon: (
        <span className="sun-gradient flex h-8 w-8 items-center justify-center rounded-full text-white shadow-[0_2px_0_#C2510F]">
          <Clock className="h-4 w-4" />
        </span>
      ),
    },
  ]

  return (
    <div className="w-full space-y-5">
      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map((tile, i) => (
          <motion.div
            key={tile.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="flex min-w-0 flex-col items-center rounded-[22px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] px-2 py-3.5 text-center shadow-[0_4px_0_var(--ow-ledge)]"
          >
            {tile.icon}
            <div className="mt-2 max-w-full truncate font-display text-[24px] font-semibold leading-none tabular-nums">{tile.value}</div>
            <div className="mt-1 max-w-full truncate text-[11.5px] font-extrabold text-[color:var(--ow-muted)]">{tile.label}</div>
          </motion.div>
        ))}
      </div>

      <div>
        <h3 className="flex items-center gap-2 font-display text-[18px] font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white" style={{ background: accentColor }}>
            <Trophy className="h-4 w-4" />
          </span>
          Reward history
        </h3>

        {rewards.length === 0 ? (
          <div className="mt-3 flex flex-col items-center rounded-[26px] border-2 border-dashed border-[color:var(--ow-border)] px-6 py-10 text-center">
            <Coin className="h-14 w-14 fun-float" />
            <p className="mt-4 font-display text-[19px] font-semibold">No rewards yet</p>
            <p className="mt-1 max-w-[260px] text-[13.5px] font-semibold text-[color:var(--ow-muted)]">Complete an offer and your {currency.toLowerCase()} will show up here.</p>
          </div>
        ) : (
          <div className="mt-3 max-h-[28rem] space-y-2.5 overflow-y-auto pb-1">
            <AnimatePresence>
              {rewards.map((reward, idx) => {
                const status = STATUS[reward.status] ?? { label: 'Unknown', chip: 'bg-[color:var(--ow-soft)] text-[color:var(--ow-muted)]', icon: AlertCircle }
                const StatusIcon = status.icon
                return (
                  <motion.div
                    key={reward.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ delay: Math.min(idx, 8) * 0.04 }}
                    className="flex items-center gap-3 rounded-[22px] border-2 border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-2.5 shadow-[0_3px_0_var(--ow-ledge)]"
                  >
                    {reward.offerImage ? (
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-[color:var(--ow-soft)]">
                        <Image src={reward.offerImage} alt={reward.offerName} width={48} height={48} className="h-full w-full object-cover" />
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[color:var(--ow-soft)]">
                        <Zap className="h-6 w-6 text-[color:var(--ow-faint)]" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-extrabold">{reward.offerName}</p>
                      <p className="mt-0.5 truncate text-[12px] font-semibold text-[color:var(--ow-muted)]">
                        <LocalTime value={reward.createdAt} />
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2.5 text-[12.5px] font-extrabold tabular-nums',
                          reward.status === 'rejected' ? 'bg-[color:var(--ow-soft)] text-[color:var(--ow-faint)] line-through' : 'bg-[#FFC024] text-[#4A2E00] shadow-[0_2px_0_#D98E00]',
                        )}
                      >
                        <Coin className="h-4 w-4" />+{reward.pointsAwarded.toLocaleString('en-US')}
                      </span>
                      <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold', status.chip)}>
                        <StatusIcon className="h-3 w-3" />
                        {status.label}
                      </span>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {stats.pendingOffers > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-start gap-2.5 rounded-[20px] border-2 border-[#CDEBFA] bg-[#EAF7FF] p-3.5 text-[#0B5E8E]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-[13px] font-semibold leading-relaxed">
            You have <span className="font-extrabold">{stats.pendingOffers}</span> pending{' '}
            {stats.pendingOffers === 1 ? 'reward' : 'rewards'}. These will be approved within 24-48 hours.
          </p>
        </motion.div>
      )}
    </div>
  )
}
