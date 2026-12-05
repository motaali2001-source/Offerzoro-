"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Zap, Copy, ExternalLink, Loader2, Check } from "lucide-react"
import Image from "next/image"

interface OfferWithImage {
  id: number
  name: string
  image?: string | null
  payoutAmount: number
  payoutType: string
  clicks?: number
  conversions?: number
  revenue?: number
}

interface PublisherTopOffersEnhancedProps {
  personalOffers: OfferWithImage[]
  networkOffers: OfferWithImage[]
  affiliateId?: string
}

export function PublisherTopOffersEnhanced({
  personalOffers = [],
  networkOffers = [],
  affiliateId = "",
}: PublisherTopOffersEnhancedProps) {
  const [selectedOffer, setSelectedOffer] = useState<OfferWithImage | null>(null)
  const [showTracking, setShowTracking] = useState(false)
  const [trackingLink, setTrackingLink] = useState("")
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)

  async function generateTrackingLink() {
    if (!selectedOffer) return
    setLoading(true)
    try {
      // Generate tracking link with offer ID and affiliate ID
      const baseUrl = window.location.origin
      const link = `${baseUrl}/offer/${selectedOffer.id}?aff=${affiliateId || "direct"}`
      setTrackingLink(link)
    } catch (error) {
      console.error("Failed to generate tracking link", error)
    } finally {
      setLoading(false)
    }
  }

  function copyToClipboard() {
    navigator.clipboard.writeText(trackingLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const OfferCardEnhanced = ({
    offer,
    isNetwork,
  }: {
    offer: OfferWithImage
    isNetwork?: boolean
  }) => {
    const cvr = offer.clicks && offer.clicks > 0 
      ? ((offer.conversions || 0) / offer.clicks * 100).toFixed(2)
      : '0.00'

    return (
      <div
        className="flex gap-4 p-4 rounded-xl border border-oz-line dark:border-gray-800 hover:shadow-lg hover:border-brand-400 dark:hover:border-brand-600 transition-all cursor-pointer group bg-oz-surface dark:bg-gray-950"
        onClick={() => {
          setSelectedOffer(offer)
          setShowTracking(true)
          setTrackingLink("")
        }}
      >
        {/* Offer Image - Larger */}
        <div
          className={`w-20 h-20 rounded-xl flex-shrink-0 overflow-hidden flex items-center justify-center border ${
            isNetwork
              ? "bg-oz-warn-soft dark:bg-amber-950/30 border-oz-warn-line dark:border-amber-800"
              : "bg-oz-brand-soft dark:bg-brand-950/30 border-oz-brand-line dark:border-brand-800"
          }`}
        >
          {offer.image ? (
            <Image
              src={offer.image}
              alt={offer.name}
              width={80}
              height={80}
              className="w-full h-full object-cover"
            />
          ) : (
            <Zap className="h-7 w-7 text-oz-brand-text dark:text-brand-400" />
          )}
        </div>

        {/* Offer Info */}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm group-hover:text-oz-brand-text dark:group-hover:text-brand-400 transition-colors truncate">
            {offer.name}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="secondary" className="text-xs font-medium">
              {offer.payoutType === 'CPA' ? 'CPA' : offer.payoutType === 'CPI' ? 'CPI' : 'CPE'}
            </Badge>
            <span className="text-xs font-semibold text-oz-good dark:text-green-400">
              ${parseFloat(offer.payoutAmount.toString()).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-3 flex-shrink-0">
          {offer.clicks !== undefined && (
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Clicks</p>
              <p className="text-lg font-bold text-oz-info dark:text-blue-400 mt-0.5">
                {offer.clicks}
              </p>
            </div>
          )}
          {offer.conversions !== undefined && (
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Conv</p>
              <p className="text-lg font-bold text-oz-brand-text dark:text-brand-400 mt-0.5">
                {offer.conversions}
              </p>
            </div>
          )}
          {offer.clicks !== undefined && (
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">CVR</p>
              <p className="text-lg font-bold text-oz-orange dark:text-orange-400 mt-0.5">
                {cvr}%
              </p>
            </div>
          )}
        </div>

        {/* Revenue */}
        {offer.revenue !== undefined && (
          <div className="flex flex-col items-end justify-center flex-shrink-0 min-w-[70px]">
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Revenue</p>
            <p className="text-lg font-bold text-oz-good dark:text-green-400 mt-0.5">
              ${offer.revenue.toFixed(2)}
            </p>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="grid md:grid-cols-2 gap-6">
        {/* Your Top Offers */}
        <Card className="border-0 shadow-lg bg-oz-surface dark:bg-gray-950">
          <CardHeader className="pb-4 border-b border-oz-line dark:border-gray-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center">
                  <Zap className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg">Your Top Offers</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Personal performance</p>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {personalOffers.length > 0 ? (
              personalOffers.map((offer) => (
                <OfferCardEnhanced key={offer.id} offer={offer} />
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-12">
                No offers yet. Start driving traffic to see your top performers.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Network Top Offers */}
        <Card className="border-0 shadow-lg bg-oz-surface dark:bg-gray-950">
          <CardHeader className="pb-4 border-b border-oz-line dark:border-gray-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                  <Zap className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg">Top Network Offers</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Network-wide leaders</p>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {networkOffers.length > 0 ? (
              networkOffers.map((offer) => (
                <OfferCardEnhanced key={offer.id} offer={offer} isNetwork />
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-12">
                Top network offers will appear here.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tracking Link Popup */}
      <Dialog open={showTracking} onOpenChange={setShowTracking}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Tracking Link</DialogTitle>
            <DialogDescription>{selectedOffer?.name}</DialogDescription>
          </DialogHeader>

          {selectedOffer && (
            <div className="space-y-4">
              {/* Offer Details */}
              <div className="flex gap-3 p-3 bg-muted rounded-lg">
                {selectedOffer.image && (
                  <Image
                    src={selectedOffer.image}
                    alt={selectedOffer.name}
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded object-cover"
                  />
                )}
                <div className="flex-1">
                  <p className="font-medium text-sm">{selectedOffer.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="secondary" className="text-xs">
                      {selectedOffer.payoutType.toUpperCase()}
                    </Badge>
                    <span className="text-sm font-semibold text-oz-good dark:text-green-400">
                      ${parseFloat(selectedOffer.payoutAmount.toString()).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Generate Button */}
              {!trackingLink && (
                <Button
                  onClick={generateTrackingLink}
                  disabled={loading}
                  className="w-full bg-brand-600 hover:bg-brand-700"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Generate Tracking Link
                    </>
                  )}
                </Button>
              )}

              {/* Tracking Link Display */}
              {trackingLink && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Your Tracking Link:</label>
                  <div className="flex gap-2">
                    <Input
                      value={trackingLink}
                      readOnly
                      className="font-mono text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={copyToClipboard}
                      className="flex-shrink-0"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-oz-good" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {copied ? "✓ Copied to clipboard" : "Click copy button or select all and copy"}
                  </p>
                </div>
              )}

              {/* Macro Info */}
              <div className="bg-oz-brand-soft dark:bg-brand-950/30 p-3 rounded-lg">
                <p className="text-xs font-medium text-oz-ink dark:text-brand-100 mb-2">
                  Share your link anywhere:
                </p>
                <ul className="text-xs text-oz-brand-ink dark:text-brand-200 space-y-1">
                  <li>• Social media posts</li>
                  <li>• Email campaigns</li>
                  <li>• Blog posts</li>
                  <li>• Forums & communities</li>
                </ul>
              </div>

              <Button
                variant="outline"
                onClick={() => setShowTracking(false)}
                className="w-full"
              >
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
