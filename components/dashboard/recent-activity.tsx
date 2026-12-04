import { formatDistanceToNow } from "date-fns"
import { ArrowRightLeft, UserPlus, Wallet, Gift } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { recentActivity, formatCurrency } from "@/lib/mock-data"

const activityIcons = {
  conversion: ArrowRightLeft,
  signup: UserPlus,
  payout: Wallet,
  offer: Gift,
}

const activityColors = {
  conversion: "bg-emerald-500/10 text-emerald-500",
  signup: "bg-blue-500/10 text-blue-500",
  payout: "bg-brand-500/10 text-brand-500",
  offer: "bg-amber-500/10 text-amber-500",
}

export function RecentActivity() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-4">
          {recentActivity.map((activity) => {
            const Icon = activityIcons[activity.type]
            return (
              <div key={activity.id} className="flex items-start gap-3">
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    activityColors[activity.type]
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-sm leading-snug">{activity.message}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>
                      {formatDistanceToNow(activity.timestamp, { addSuffix: true })}
                    </span>
                    {activity.amount && (
                      <>
                        <span>•</span>
                        <span className="font-medium text-foreground">
                          {formatCurrency(activity.amount)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
