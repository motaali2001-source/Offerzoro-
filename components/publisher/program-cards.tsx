import Link from "next/link"
import { ArrowRight, ShieldCheck, Users } from "lucide-react"
import type { LevelStatus } from "@/lib/programs/levels"
import type { QualityReport } from "@/lib/programs/quality"
import { GRADE } from "@/lib/programs/quality-grade"
import { formatMoney } from "@/lib/money"
import { LevelBadge, levelTheme } from "@/components/publisher/level-badge"
import { InviteLink } from "@/components/publisher/invite-link"
import { Label, Surface } from "@/components/publisher/studio"

const money = (n: number) => formatMoney(n)

/** Home: level, invite and traffic quality, side by side. */
export function ProgramCards({
  level,
  invite,
  quality,
}: {
  level: LevelStatus | null
  invite: { link: string; rate: number; months: number; enabled: boolean; blocked: boolean; earnedThisMonth: number; signups: number } | null
  quality: QualityReport | null
}) {
  const idx = level ? level.levels.findIndex((l) => l.key === level.current.key) : 0
  const theme = levelTheme(idx)
  const g = quality ? GRADE[quality.grade] : null
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:gap-5">
      {level && (
        <Link href="/publisher/rewards" className="group block">
          <Surface className="relative h-full overflow-hidden p-5 transition-colors group-hover:border-white/[0.14] sm:p-6">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full" style={{ background: `radial-gradient(closest-side, ${theme.glow}, transparent)` }} />
            <div className="relative flex items-center gap-4">
              <LevelBadge index={idx} size={54} />
              <div className="min-w-0">
                <Label>Your level</Label>
                <p className="mt-0.5 font-display text-[22px] font-semibold tracking-[-0.03em] text-white">{level.current.name}</p>
                <p className="text-[12.5px]" style={{ color: theme.text }}>
                  {level.enabled && level.current.bonus > 0 ? `+${level.current.bonus}% on every conversion` : "No bonus yet"}
                </p>
              </div>
            </div>
            {level.next ? (
              <div className="relative mt-5">
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(3, level.progress * 100)}%`, background: `linear-gradient(90deg, ${levelTheme(idx + 1).to}, ${levelTheme(idx + 1).from})` }} />
                </div>
                <p className="mt-2 flex items-center justify-between text-[12.5px] text-white/55">
                  <span>
                    {money(level.toNext)} to {level.next.name} (+{level.next.bonus}%)
                  </span>
                  <ArrowRight className="h-4 w-4 text-white/30 transition-transform group-hover:translate-x-0.5" />
                </p>
              </div>
            ) : (
              <p className="relative mt-5 text-[12.5px] text-white/55">Top level reached.</p>
            )}
          </Surface>
        </Link>
      )}

      {invite && (
        <Surface className="flex h-full flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Label>Invite &amp; earn</Label>
              <p className="mt-0.5 font-display text-[22px] font-semibold tracking-[-0.03em] text-white">
                {invite.rate}% <span className="text-[14px] font-medium text-white/50">of their earnings</span>
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3DDC97]/12 text-[#3DDC97]">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-white/50">
            {invite.signups ? `${invite.signups} joined with your link · ${money(invite.earnedThisMonth)} this month` : `For ${invite.months ? `${invite.months} months` : "as long as they're active"}, paid by us.`}
          </p>
          <div className="mt-auto pt-4">
            {invite.enabled && !invite.blocked ? (
              <InviteLink link={invite.link} rate={invite.rate} compact />
            ) : (
              <p className="text-[12.5px] text-white/45">{invite.blocked ? "Your invite link is off." : "Invites are paused right now."}</p>
            )}
            <Link href="/publisher/rewards/invite" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#C2B6FF] hover:text-white">
              How it works <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Surface>
      )}

      {quality && g && (
        <Link href="/publisher/quality" className="group block">
          <Surface className="h-full p-5 transition-colors group-hover:border-white/[0.14] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Label>Traffic quality</Label>
                <p className="mt-0.5 font-display text-[22px] font-semibold tracking-[-0.03em]" style={{ color: g.color }}>
                  {g.label}
                </p>
              </div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-[15px] font-semibold tabular-nums text-white" style={{ borderColor: g.color }}>
                {quality.early ? <ShieldCheck className="h-5 w-5 text-white/60" /> : quality.score}
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-white/55">
              {quality.issues[0] ? quality.issues[0].title : quality.early ? "Your score appears once you have some traffic." : "No problems found in your last 30 days."}
            </p>
            <p className="mt-4 flex items-center justify-between text-[12.5px] text-white/45">
              <span>{quality.metrics.approvalRate === null ? "No settled conversions yet" : `${Math.round(quality.metrics.approvalRate * 100)}% approved`}</span>
              <ArrowRight className="h-4 w-4 text-white/30 transition-transform group-hover:translate-x-0.5" />
            </p>
          </Surface>
        </Link>
      )}
    </div>
  )
}
