import Link from "next/link"
import { cn } from "@/lib/utils"

const ITEMS = [
  { key: "walls", label: "Walls", href: "/dashboard/offerwalls" },
  { key: "users", label: "Users & blocks", href: "/dashboard/offerwalls/users" },
  { key: "offers", label: "Offers & boosts", href: "/dashboard/offerwalls/offers" },
  { key: "postbacks", label: "Reward postbacks", href: "/dashboard/offerwalls/postbacks" },
  { key: "activity", label: "Live activity", href: "/dashboard/offerwalls/activity" },
] as const

export type OfferwallSection = (typeof ITEMS)[number]["key"]

/** Section switcher shared by every admin offerwall page. */
export function OfferwallNav({ active }: { active: OfferwallSection }) {
  return (
    <nav aria-label="Offerwall sections" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {ITEMS.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={active === item.key ? "page" : undefined}
          className={cn(
            "pressable shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold ring-1 ring-inset transition-colors",
            active === item.key ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10 hover:bg-white/[0.03]",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}
