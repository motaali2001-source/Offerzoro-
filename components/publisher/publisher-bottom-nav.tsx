"use client"

import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import { Activity, Gift, LayoutDashboard, LayoutGrid } from "lucide-react"
import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/publisher", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/publisher/offerwall", label: "Offerwall", icon: LayoutGrid },
  { href: "/publisher/offers", label: "Offers", icon: Gift },
  { href: "/publisher/conversions", label: "Activity", icon: Activity },
]

function TabIcon({ icon: Icon, active }: { icon: typeof Gift; active: boolean }) {
  const { pending } = useLinkStatus()
  return pending ? (
    <span
      aria-hidden="true"
      className={cn("h-5 w-5 animate-spin rounded-full border-2", active ? "border-white/30 border-t-white" : "border-[#6A4CFF]/25 border-t-[#6A4CFF]")}
    />
  ) : (
    <Icon className="h-5 w-5" />
  )
}

/**
 * Floating tab bar for phones and tablets. It is solid (no blur) so scrolling
 * stays smooth on every phone, and the page leaves room for it at the bottom.
 */
export function PublisherBottomNav() {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-50 rounded-[26px] border-2 border-[#EEE9FD] bg-white p-1.5 shadow-[0_6px_0_#EEE9FD,0_24px_50px_-20px_rgba(28,20,66,0.45)] lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {ITEMS.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex select-none flex-col items-center gap-1 rounded-[18px] py-2 text-[11.5px] font-extrabold transition-[background-color,color,transform,box-shadow] duration-150 active:translate-y-[2px]",
                active
                  ? "bg-[linear-gradient(135deg,#7C5CFF,#6A4CFF)] text-white shadow-[0_3px_0_#4527D6]"
                  : "text-[#1C1442]/55 hover:text-[#1C1442]",
              )}
            >
              <TabIcon icon={item.icon} active={active} />
              {item.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
