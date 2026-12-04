"use client"

import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import { Activity, Gift, LayoutDashboard, LayoutGrid } from "lucide-react"
import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/publisher", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/publisher/offers", label: "Offers", icon: Gift },
  { href: "/publisher/offerwall", label: "Offerwall", icon: LayoutGrid },
  { href: "/publisher/conversions", label: "Conversions", icon: Activity },
]

function TabIcon({ icon: Icon }: { icon: typeof Gift }) {
  const { pending } = useLinkStatus()
  return pending ? (
    <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-white/25 border-t-white" />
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
      className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-50 rounded-[24px] bg-[#0B0A1F] p-1.5 shadow-[0_20px_50px_-20px_rgba(11,10,31,0.85)] ring-1 ring-white/10 lg:hidden"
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
                "flex select-none flex-col items-center gap-1 rounded-[18px] py-2 text-[11px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-95",
                active ? "bg-[#6C5CFF] text-white" : "text-white/55 hover:text-white",
              )}
            >
              <TabIcon icon={item.icon} />
              {item.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
