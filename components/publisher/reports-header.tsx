import { ScreenHeader, SegmentedLinks } from "@/components/publisher/studio"

const VIEWS = [
  { href: "/publisher/statistics", label: "Insights" },
  { href: "/publisher/conversions", label: "Conversions" },
  { href: "/publisher/reversals", label: "Chargebacks" },
  { href: "/publisher/quality", label: "Quality" },
]

/** Shared top of the Reports section, with the Insights / Conversions switch. */
export function ReportsHeader({ active }: { active: "/publisher/statistics" | "/publisher/conversions" | "/publisher/reversals" | "/publisher/quality" }) {
  return (
    <ScreenHeader
      note="Reports"
      title={active === "/publisher/statistics" ? "Performance" : active === "/publisher/reversals" ? "Chargebacks & rejections" : active === "/publisher/quality" ? "Traffic quality" : "Conversions"}
      subtitle={
        active === "/publisher/statistics"
          ? "Compare approved earnings, clicks and conversion outcomes in UTC."
          : active === "/publisher/quality"
            ? "How advertisers see your traffic, and what to fix so conversions stay approved."
            : active === "/publisher/reversals"
              ? "Review affected payouts by offer, reason and conversion date in India time."
            : "Every conversion your traffic completes, with its status and postback."
      }
      actions={<SegmentedLinks items={VIEWS} active={active} />}
    />
  )
}
