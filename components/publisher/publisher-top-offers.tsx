"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Zap } from "lucide-react"

interface OfferStats {
  name: string
  clicks: number
  conversions: number
  cvr: number
  revenue: number
  icon?: string
}

interface PublisherTopOffersProps {
  personalOffers: OfferStats[]
  networkOffers: OfferStats[]
}

export function PublisherTopOffers({
  personalOffers = [],
  networkOffers = [],
}: PublisherTopOffersProps) {
  const OfferCard = ({ offer, isNetwork }: { offer: OfferStats; isNetwork?: boolean }) => (
    <div className="flex items-center gap-3 p-4 rounded-lg border border-oz-line dark:border-gray-800 hover:border-brand-400 dark:hover:border-brand-600 transition-colors">
      <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${
        isNetwork 
          ? 'bg-oz-warn-soft dark:bg-amber-950/30 text-oz-warn dark:text-amber-400'
          : 'bg-oz-brand-soft dark:bg-brand-950/30 text-oz-brand-text dark:text-brand-400'
      }`}>
        {offer.icon ? (
          <span className="text-xl">{offer.icon}</span>
        ) : (
          <Zap className="h-6 w-6" />
        )}
      </div>
      
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{offer.name}</p>
        <p className="text-xs text-muted-foreground">{offer.clicks} clicks</p>
      </div>

      <div className="flex flex-col items-end gap-1 flex-shrink-0">
        <div className="flex gap-2">
          <span className="text-xs font-mono font-medium">{offer.conversions}</span>
          <span className={`text-xs font-medium ${
            offer.cvr > 50 
              ? 'text-oz-good dark:text-green-400'
              : offer.cvr > 20
              ? 'text-oz-warn dark:text-amber-400'
              : 'text-oz-bad dark:text-red-400'
          }`}>
            {offer.cvr.toFixed(1)}%
          </span>
        </div>
        <p className="text-sm font-semibold text-oz-good dark:text-green-400">
          ${offer.revenue.toFixed(2)}
        </p>
      </div>
    </div>
  )

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Your Top Offers */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-oz-brand-soft-2 dark:bg-brand-950 flex items-center justify-center">
              <Zap className="h-4 w-4 text-oz-brand-text dark:text-brand-400" />
            </div>
            Your Top Offers
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Personal performance</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {personalOffers.length > 0 ? (
            personalOffers.map((offer, idx) => (
              <OfferCard key={idx} offer={offer} />
            ))
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              No offers yet. Start driving traffic to see your top performers.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Network Top Offers */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-oz-warn-soft dark:bg-amber-950 flex items-center justify-center">
              <Zap className="h-4 w-4 text-oz-warn dark:text-amber-400" />
            </div>
            Network Leaders
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Network-wide leaders</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {networkOffers.length > 0 ? (
            networkOffers.map((offer, idx) => (
              <OfferCard key={idx} offer={offer} isNetwork />
            ))
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              Top network offers will appear here.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
