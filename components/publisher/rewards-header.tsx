import { ScreenHeader, SegmentedLinks } from "@/components/publisher/studio"

const VIEWS = [
  { href: "/publisher/rewards", label: "Levels" },
  { href: "/publisher/rewards/invite", label: "Invite & earn" },
]

/** Top of the Rewards section: Levels / Invite & earn. */
export function RewardsHeader({ active }: { active: "/publisher/rewards" | "/publisher/rewards/invite" }) {
  return (
    <ScreenHeader
      title="Rewards"
      subtitle={
        active === "/publisher/rewards"
          ? "Earn more each month and move up: every level adds a bonus on top of every conversion."
          : "Bring other publishers to OfferZoro and earn a share of what they make, paid by us."
      }
      actions={<SegmentedLinks items={VIEWS} active={active} />}
    />
  )
}
