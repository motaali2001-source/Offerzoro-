// Admin teams and what each one can see and do. Shared by server and client
// code (no database access here).

export const TEAMS = ["owner", "finance", "support", "offers"] as const
export type Team = (typeof TEAMS)[number]

export const TEAM_INFO: Record<Team, { label: string; short: string; description: string; tone: string }> = {
  owner: {
    label: "Owner",
    short: "Owner",
    description: "Everything, including team, settings and the activity log.",
    tone: "bg-[#F2F0FF] text-[#4C2EE6] ring-[#4C2EE6]/15",
  },
  finance: {
    label: "Finance",
    short: "Finance",
    description: "Payouts, balances, payout holds and payment chats.",
    tone: "bg-[#E7F8F1] text-[#047857] ring-[#047857]/15",
  },
  support: {
    label: "Support",
    short: "Support",
    description: "Publisher accounts, approvals, support chats and announcements.",
    tone: "bg-[#E6F5FD] text-[#0369A1] ring-[#0369A1]/15",
  },
  offers: {
    label: "Offers & tracking",
    short: "Offers",
    description: "Offers, networks, conversions, postbacks and tracking chats.",
    tone: "bg-[#FEF5E2] text-[#9A5B00] ring-[#9A5B00]/15",
  },
}

export type Area =
  | "overview"
  | "reports"
  | "publishers"
  | "offerwalls"
  | "offers"
  | "networks"
  | "conversions"
  | "postbacks"
  | "payouts"
  | "fraud"
  | "support"
  | "inbox"
  | "announcements"
  | "team"
  | "activity"
  | "settings"
  | "programs"

const ALL: Team[] = ["owner", "finance", "support", "offers"]

export const AREA_ACCESS: Record<Area, Team[]> = {
  overview: ALL,
  reports: ["owner", "finance", "offers"],
  publishers: ["owner", "finance", "support"],
  offerwalls: ["owner", "support", "offers"],
  offers: ["owner", "offers"],
  networks: ["owner", "offers"],
  conversions: ["owner", "finance", "offers"],
  postbacks: ["owner", "offers"],
  payouts: ["owner", "finance"],
  fraud: ["owner", "finance", "offers"],
  support: ALL,
  inbox: ["owner", "support"],
  announcements: ["owner", "support"],
  team: ["owner"],
  activity: ["owner"],
  settings: ["owner"],
  programs: ["owner", "finance", "support"],
}

export type Permission =
  | "payouts.manage"
  | "balance.adjust"
  | "publishers.manage"
  | "publishers.hold"
  | "publishers.impersonate"
  | "conversions.review"
  | "offers.manage"
  | "settings.manage"
  | "team.manage"
  | "announcements.manage"
  | "support.manage"
  | "programs.manage"
  | "fraud.manage"

export const PERMISSIONS: Record<Permission, Team[]> = {
  "payouts.manage": ["owner", "finance"],
  "balance.adjust": ["owner", "finance"],
  "publishers.manage": ["owner", "support"],
  "publishers.hold": ["owner", "finance"],
  "publishers.impersonate": ["owner", "support"],
  "conversions.review": ["owner", "offers"],
  "offers.manage": ["owner", "offers"],
  "settings.manage": ["owner"],
  "team.manage": ["owner"],
  "announcements.manage": ["owner", "support"],
  "support.manage": ["owner", "support"],
  "programs.manage": ["owner", "finance"],
  /** Bulk reversals, reversal rules and traffic blocks. */
  "fraud.manage": ["owner", "finance", "offers"],
}

/** Which page each admin path belongs to (longest prefix wins). */
export const PATH_AREAS: [string, Area][] = [
  ["/dashboard/statistics", "reports"],
  ["/dashboard/affiliates", "publishers"],
  ["/dashboard/offerwalls", "offerwalls"],
  ["/dashboard/offers", "offers"],
  ["/dashboard/networks", "networks"],
  ["/dashboard/conversions", "conversions"],
  ["/dashboard/postbacks", "postbacks"],
  ["/dashboard/missing-postbacks", "postbacks"],
  ["/dashboard/payouts", "payouts"],
  ["/dashboard/invoices", "payouts"],
  ["/dashboard/fraud", "fraud"],
  ["/dashboard/reversals", "fraud"],
  ["/dashboard/support", "support"],
  ["/dashboard/inbox", "inbox"],
  ["/dashboard/announcements", "announcements"],
  ["/dashboard/team", "team"],
  ["/dashboard/activity", "activity"],
  ["/dashboard/settings", "settings"],
  ["/dashboard/programs", "programs"],
]

export function areaForPath(path: string): Area {
  for (const [prefix, area] of PATH_AREAS) {
    if (path === prefix || path.startsWith(prefix + "/")) return area
  }
  return "overview"
}

/** Support chat topics, and which team answers each one. */
export const SUPPORT_TOPICS = [
  { key: "payments", label: "Payments & payouts", team: "finance" as Team, hint: "Payout dates, methods, missing payments" },
  { key: "tracking", label: "Offers & tracking", team: "offers" as Team, hint: "Missing conversions, offer questions, postbacks" },
  { key: "offerwall", label: "Offerwall setup", team: "support" as Team, hint: "Creating a wall, rewards, integration" },
  { key: "account", label: "Account & profile", team: "support" as Team, hint: "Approval, login, profile details" },
  { key: "other", label: "Something else", team: "support" as Team, hint: "Anything that doesn't fit above" },
] as const

export type SupportTopic = (typeof SUPPORT_TOPICS)[number]["key"]

export function topicInfo(key: string) {
  return SUPPORT_TOPICS.find((t) => t.key === key) ?? SUPPORT_TOPICS[SUPPORT_TOPICS.length - 1]
}

/** Groups of the activity log (the action prefix before the dot). */
export const ACTIVITY_GROUPS = {
  team: "Team",
  payout: "Payouts",
  balance: "Balances",
  publisher: "Publishers",
  conversion: "Conversions",
  support: "Support",
  settings: "Settings",
  announcement: "Announcements",
  program: "Levels & referrals",
  wall: "Offerwalls",
  network: "Networks",
  reversal: "Reversals",
  fraud: "Fraud & blocks",
  invoice: "Invoices",
} as const
