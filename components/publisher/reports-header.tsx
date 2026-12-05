import { ScreenHeader, SegmentedLinks } from "@/components/publisher/studio"

const VIEWS = [
  { href: "/publisher/statistics", label: "Insights" },
  { href: "/publisher/conversions", label: "Conversions" },
]

/** Shared top of the Reports section, with the Insights / Conversions switch. */
export function ReportsHeader({ active }: { active: "/publisher/statistics" | "/publisher/conversions" }) {
  return (
    <ScreenHeader
      title="Reports"
      subtitle={
        active === "/publisher/statistics"
          ? "Earnings, clicks and conversions for any range, and where they come from."
          : "Every conversion your traffic completes, with its status and postback."
      }
      actions={<SegmentedLinks items={VIEWS} active={active} />}
    />
  )
}
