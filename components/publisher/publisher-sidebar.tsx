"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { 
  BarChart3, 
  Briefcase, 
  Settings, 
  LogOut, 
  HelpCircle,
  Zap,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const navigationItems = [
  { label: "Dashboard", href: "/publisher", icon: BarChart3 },
  { label: "Conversions", href: "/publisher/conversions", icon: Zap },
  { label: "Offerwalls", href: "/publisher/offerwall", icon: Briefcase },
  { label: "Settings", href: "/publisher/profile", icon: Settings },
]

const helpItems = [
  { label: "Help", icon: HelpCircle, action: () => {} },
]

export function PublisherSidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-64 bg-oz-surface dark:bg-ink border-r border-oz-line dark:border-gray-800 flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-oz-line dark:border-gray-800">
        <Link href="/publisher" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-600 to-brand-700 flex items-center justify-center">
            <span className="text-white font-bold text-sm">A</span>
          </div>
          <span className="font-bold text-lg">OfferZoro</span>
        </Link>
        <p className="text-xs text-muted-foreground mt-1">Publisher</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {navigationItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <Link key={item.href} href={item.href}>
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-start gap-3 text-base font-medium",
                  isActive
                    ? "bg-oz-brand-soft-2 dark:bg-brand-950 text-oz-brand-ink dark:text-brand-300"
                    : "text-oz-body dark:text-gray-300 hover:bg-oz-soft-2 dark:hover:bg-gray-900"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Button>
            </Link>
          )
        })}
      </nav>

      {/* Help & Settings */}
      <div className="p-4 space-y-2 border-t border-oz-line dark:border-gray-800">
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-oz-body dark:text-gray-300 hover:bg-oz-soft-2 dark:hover:bg-gray-900"
        >
          <HelpCircle className="h-5 w-5" />
          Help & Support
        </Button>
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-oz-bad dark:text-red-400 hover:bg-oz-bad-soft dark:hover:bg-red-950/20"
        >
          <LogOut className="h-5 w-5" />
          Logout
        </Button>
      </div>
    </aside>
  )
}
