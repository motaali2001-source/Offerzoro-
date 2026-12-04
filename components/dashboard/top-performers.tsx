import Link from "next/link"
import { ArrowUpRight, ArrowDownRight } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { topAffiliates, topOffers, formatCurrency } from "@/lib/mock-data"

export function TopPerformers() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Top Affiliates */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-medium">Top Affiliates</CardTitle>
          <Link
            href="/affiliates"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-4">
            {topAffiliates.map((affiliate, index) => (
              <div key={affiliate.id} className="flex items-center gap-4">
                <span className="text-sm font-medium text-muted-foreground w-4">
                  {index + 1}
                </span>
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="bg-primary/10 text-primary text-sm">
                    {affiliate.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{affiliate.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {affiliate.conversions.toLocaleString()} conversions
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">{formatCurrency(affiliate.revenue)}</p>
                  <div className="flex items-center justify-end gap-1">
                    {affiliate.change >= 0 ? (
                      <ArrowUpRight className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3 text-red-500" />
                    )}
                    <span
                      className={cn(
                        "text-xs",
                        affiliate.change >= 0 ? "text-emerald-500" : "text-red-500"
                      )}
                    >
                      {affiliate.change >= 0 ? "+" : ""}
                      {affiliate.change}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Top Offers */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-medium">Top Offers</CardTitle>
          <Link
            href="/offers"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-4">
            {topOffers.map((offer, index) => (
              <div key={offer.id} className="flex items-center gap-4">
                <span className="text-sm font-medium text-muted-foreground w-4">
                  {index + 1}
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary">
                  <span className="text-sm font-semibold">
                    {offer.name.charAt(0)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{offer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {offer.conversions.toLocaleString()} conversions
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">{formatCurrency(offer.revenue)}</p>
                  <div className="flex items-center justify-end gap-1">
                    {offer.change >= 0 ? (
                      <ArrowUpRight className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3 text-red-500" />
                    )}
                    <span
                      className={cn(
                        "text-xs",
                        offer.change >= 0 ? "text-emerald-500" : "text-red-500"
                      )}
                    >
                      {offer.change >= 0 ? "+" : ""}
                      {offer.change}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
