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
      className={cn("h-5 w-5 animate-spin rounded-full border", "border-oz-brand/25 border-t-oz-brand")}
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
      className="fixed inset-x-0 bottom-0 z-50 border-t border-oz-line bg-oz-surface/95 px-2 pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden"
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
                "flex select-none flex-col items-center gap-1 rounded-lg py-1.5 text-[11.5px] font-medium transition-colors duration-150",
                active ? "text-oz-brand-ink" : "text-oz-faint hover:text-oz-ink",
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
