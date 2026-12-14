'use client'

import { LocalTime } from "@/components/shared/local-time"
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'
import { Clock, CheckCircle2, AlertCircle, Gift, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CurrencyToken, accentInk, tint } from './wall-theme'

interface Reward {
  id: number
  offerId: number
  status: 'credited' | 'pending' | 'reversed' | 'started'
  pointsAwarded: number
  pendingPoints?: number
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
  /** Whether the wall uses its dark theme (only changes how the accent colour is shown). */
  dark?: boolean
}

const STATUS: Record<string, { label: string; chip: string; icon: typeof Clock }> = {
  credited: { label: 'Credited', chip: 'bg-[color:var(--ow-good-bg)] text-[color:var(--ow-good-text)]', icon: CheckCircle2 },
  pending: { label: 'Waiting for approval', chip: 'bg-[color:var(--ow-warn-bg)] text-[color:var(--ow-warn-text)]', icon: Clock },
  reversed: { label: 'Reversed', chip: 'bg-[color:var(--ow-bad-bg)] text-[color:var(--ow-bad-text)]', icon: AlertCircle },
  started: { label: 'Not completed yet', chip: 'bg-[color:var(--ow-soft)] text-[color:var(--ow-muted)]', icon: Clock },
}

function RewardArt({ name, image }: { name: string; image: string | null }) {
  const [failed, setFailed] = useState(false)
  if (image && !failed) {
    return (
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[color:var(--ow-soft)] ring-1 ring-inset ring-black/5">
        <Image
          src={image}
          alt=""
          width={40}
          height={40}
          unoptimized
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    )
  }
  const hue = Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0) % 360
  return (
    <div
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[13px] font-semibold text-white"
      style={{ background: `linear-gradient(140deg, hsl(${hue} 68% 56%), hsl(${(hue + 24) % 360} 66% 42%))` }}
    >
      {name.trim().charAt(0).toUpperCase() || "O"}
    </div>
  )
}

export function OfferwallRewardsTracker({
  apiKey,
  userId,
  currency,
  accentColor,
  dark = false,
}: RewardsTrackerProps) {
  const [rewards, setRewards] = useState<Reward[]>([])
  const [stats, setStats] = useState({
    totalPoints: 0,
    pendingPoints: 0,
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
            pendingPoints: data.pendingPoints || 0,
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

  const ink = accentInk(accentColor, dark)
  const shimmer = dark ? "portal-shimmer-dark" : "portal-shimmer"

  if (loading) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading rewards">
        <div className="grid grid-cols-3 gap-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-[104px] rounded-xl")} />
          ))}
        </div>
        <div className="space-y-px overflow-hidden rounded-2xl">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={cn(shimmer, "h-[66px]")} />
          ))}
        </div>
      </div>
    )
  }

  const tiles = [
    {
      label: `${currency} earned`,
      value: stats.totalPoints.toLocaleString('en-US'),
      icon: <CurrencyToken className="h-4 w-4" />,
      style: { background: tint(accentColor, dark ? 20 : 11), color: ink },
      cls: '',
    },
    {
      label: 'Offers credited',
      value: stats.completedOffers.toLocaleString('en-US'),
      icon: <CheckCircle2 className="h-4 w-4" />,
      style: undefined,
      cls: 'bg-[color:var(--ow-good-bg)] text-[color:var(--ow-good-text)]',
    },
    {
      label: `${currency} waiting`,
      value: stats.pendingPoints.toLocaleString('en-US'),
      icon: <Clock className="h-4 w-4" />,
      style: undefined,
      cls: 'bg-[color:var(--ow-warn-bg)] text-[color:var(--ow-warn-text)]',
    },
  ]

  return (
    <div className="w-full space-y-6">
      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map((tile, i) => (
          <motion.div
            key={tile.label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="min-w-0 rounded-xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] p-3.5 shadow-[var(--ow-shadow)]"
          >
            <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', tile.cls)} style={tile.style}>
              {tile.icon}
            </span>
            <div className="mt-2.5 truncate text-[20px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{tile.value}</div>
            <div className="mt-1.5 truncate text-[12px] text-[color:var(--ow-muted)]">{tile.label}</div>
          </motion.div>
        ))}
      </div>

      {stats.pendingPoints > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl bg-[color:var(--ow-info-bg)] px-3.5 py-3 text-[color:var(--ow-info-text)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-[13px] leading-relaxed">
            <span className="font-semibold">{stats.pendingPoints.toLocaleString('en-US')} {currency.toLowerCase()}</span> are waiting
            for approval. They are added to your balance as soon as the advertiser confirms the offer.
          </p>
        </div>
      )}

      <section aria-label="Reward history">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[16px] font-semibold tracking-[-0.01em]">Reward history</h3>
          {rewards.length > 0 && <span className="text-[12.5px] text-[color:var(--ow-faint)]">{rewards.length} offers</span>}
        </div>

        {rewards.length === 0 ? (
          <div className="mt-3 flex flex-col items-center rounded-2xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--ow-soft)] text-[color:var(--ow-faint)]">
              <Gift className="h-5 w-5" />
            </span>
            <p className="mt-4 text-[16px] font-semibold">No rewards yet</p>
            <p className="mt-1 max-w-[260px] text-[13.5px] text-[color:var(--ow-muted)]">
              Complete an offer and your {currency.toLowerCase()} will show up here.
            </p>
          </div>
        ) : (
          <ul className="mt-3 max-h-[30rem] divide-y divide-[color:var(--ow-border)] overflow-y-auto rounded-2xl border border-[color:var(--ow-border)] bg-[color:var(--ow-card)] shadow-[var(--ow-shadow)]">
            {rewards.map((reward) => {
              const status = STATUS[reward.status] ?? { label: 'Unknown', chip: 'bg-[color:var(--ow-soft)] text-[color:var(--ow-muted)]', icon: AlertCircle }
              const StatusIcon = status.icon
              const rejected = reward.status === 'reversed'
              const started = reward.status === 'started'
              return (
                <li key={reward.id} className="flex items-center gap-3 px-3.5 py-3">
                  <RewardArt name={reward.offerName} image={reward.offerImage} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{reward.offerName}</p>
                    <p className="mt-0.5 truncate text-[12px] text-[color:var(--ow-muted)]">
                      <LocalTime value={reward.createdAt} />
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[13.5px] font-semibold tabular-nums',
                        rejected && 'text-[color:var(--ow-faint)] line-through',
                        started && 'text-[color:var(--ow-faint)]',
                      )}
                      style={rejected || started ? undefined : { color: ink }}
                    >
                      <CurrencyToken className="h-3.5 w-3.5" />{started ? 'up to ' : '+'}{reward.pointsAwarded.toLocaleString('en-US')}
                    </span>
                    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium', status.chip)}>
                      <StatusIcon className="h-3 w-3" />
                      {status.label}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
