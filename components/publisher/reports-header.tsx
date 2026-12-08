import { ScreenHeader, SegmentedLinks } from "@/components/publisher/studio"

const VIEWS = [
  { href: "/publisher/statistics", label: "Insights" },
  { href: "/publisher/conversions", label: "Conversions" },
  { href: "/publisher/quality", label: "Quality" },
]

/** Shared top of the Reports section, with the Insights / Conversions switch. */
export function ReportsHeader({ active }: { active: "/publisher/statistics" | "/publisher/conversions" | "/publisher/quality" }) {
  return (
    <ScreenHeader
      title="Reports"
      subtitle={
        active === "/publisher/statistics"
          ? "Earnings, clicks and conversions for any range, and where they come from."
          : active === "/publisher/quality"
            ? "How advertisers see your traffic, and what to fix so conversions stay approved."
            : "Every conversion your traffic completes, with its status and postback."
      }
      actions={<SegmentedLinks items={VIEWS} active={active} />}
    />
  )
}
