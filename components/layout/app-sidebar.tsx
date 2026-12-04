"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Gift,
  Users,
  Wallet,
  Settings,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  AlertTriangle,
  LogOut,
  CheckCircle,
  LayoutGrid,
  BarChart3,
  Activity,
  ShieldAlert,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { OfferZoroLogo } from "@/components/shared/offerzoro-logo"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { authClient } from "@/lib/auth-client"
import { useRouter } from "next/navigation"

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/statistics", label: "Statistics", icon: BarChart3 },
  { href: "/dashboard/offers", label: "Offers", icon: Gift },
  { href: "/dashboard/offerwalls", label: "Publisher Offerwalls", icon: LayoutGrid },
  { href: "/dashboard/offerwalls/activity", label: "Offerwall Activity", icon: Activity },
  { href: "/dashboard/requests", label: "Publisher Approvals", icon: ClipboardList },
  { href: "/dashboard/conversions", label: "Conversions", icon: CheckCircle },
  { href: "/dashboard/chargebacks", label: "Chargebacks", icon: AlertTriangle },
  { href: "/dashboard/fraud", label: "Fraud & Risk", icon: ShieldAlert },
  { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
]

const bottomNavItems = [
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
]

interface AppSidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()

  const handleSignOut = async () => {
    await authClient.signOut()
    router.push("/")
  }

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-slate-800 bg-slate-950 transition-all duration-200",
          collapsed ? "w-[60px]" : "w-[240px]"
        )}
      >
        {/* Logo */}
        <div className={cn("flex h-14 shrink-0 items-center border-b border-sidebar-border", collapsed ? "justify-center px-2" : "px-4")}>
          <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400 shadow-lg shadow-cyan-400/20">
                <OfferZoroLogo className="h-4 w-4 text-slate-950" />
            </div>
            {!collapsed && (
              <span className="text-sm font-semibold tracking-tight text-white">
                OfferZoro
              </span>
            )}
          </Link>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 overflow-y-auto py-3">
          <div className={cn("space-y-0.5", collapsed ? "px-2" : "px-3")}>
            {!collapsed && (
              <div className="mb-2 flex items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                <span>Operations</span><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </div>
            )}
            {navItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href))
              const Icon = item.icon

              const linkContent = (
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all",
                    isActive
                      ? "bg-cyan-400/10 text-cyan-300 shadow-sm ring-1 ring-cyan-400/20"
                      : "text-slate-400 hover:bg-white/5 hover:text-white",
                    collapsed && "justify-center px-2"
                  )}
                >
                  <Icon className={cn("shrink-0", collapsed ? "h-5 w-5" : "h-4 w-4")} />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              )

              if (collapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                    <TooltipContent side="right" sideOffset={8} className="text-xs font-medium">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                )
              }

              return <div key={item.href}>{linkContent}</div>
            })}
          </div>
        </nav>

        {/* Bottom Navigation */}
        <div className={cn("shrink-0 border-t border-sidebar-border py-3", collapsed ? "px-2" : "px-3")}>
          <div className="space-y-0.5">
            {bottomNavItems.map((item) => {
              const isActive = pathname.startsWith(item.href)
              const Icon = item.icon

              const linkContent = (
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all",
                    isActive
                      ? "bg-cyan-400/10 text-cyan-300 shadow-sm ring-1 ring-cyan-400/20"
                      : "text-slate-400 hover:bg-white/5 hover:text-white",
                    collapsed && "justify-center px-2"
                  )}
                >
                  <Icon className={cn("shrink-0", collapsed ? "h-5 w-5" : "h-4 w-4")} />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              )

              if (collapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                    <TooltipContent side="right" sideOffset={8} className="text-xs font-medium">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                )
              }

              return <div key={item.href}>{linkContent}</div>
            })}

            {/* Sign Out */}
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center justify-center rounded-md px-2 py-2 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent/50 hover:text-white"
                  >
                    <LogOut className="h-5 w-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={8} className="text-xs font-medium">
                  Sign out
                </TooltipContent>
              </Tooltip>
            ) : (
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent/50 hover:text-white"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign out</span>
              </button>
            )}
          </div>

          {/* Collapse Toggle */}
          <div className="mt-3 border-t border-white/10 pt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(
                "h-10 w-full border border-white/10 bg-white/5 text-slate-300 hover:bg-cyan-400/10 hover:text-cyan-300",
                collapsed ? "justify-center px-0" : "justify-start px-2.5"
              )}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  <span className="text-xs font-semibold tracking-wide">Collapse sidebar</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </aside>
    </TooltipProvider>
  )
}
