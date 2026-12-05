"use client"

import { formatMoney } from "@/lib/money"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { getTrackingLink } from "@/app/actions/publisher"
import { toast } from "sonner"
import { Copy, Check, ExternalLink, ChevronDown, Share2, Link2, X } from "lucide-react"
import { OfferIcon } from "@/components/home/offer-icon"

interface GetLinkButtonProps {
  offerId: number
  offerName: string
  offerImage?: string | null
  payout?: string | number | null
  category?: string | null
  existingLink?: string | null
  compact?: boolean
}

export function GetLinkButton({ offerId, offerName, offerImage, payout, category, existingLink, compact = false }: GetLinkButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [trackingLink, setTrackingLink] = useState<string | null>(existingLink || null)
  const [copied, setCopied] = useState(false)
  const [showSubIds, setShowSubIds] = useState(false)
  
  // Sub IDs 1-5 and the publisher's own click ID. All of them come back in
  // the publisher's postback ({sub1}..{sub5}, {click_id}).
  const [subIds, setSubIds] = useState<string[]>(["", "", "", "", ""])
  const [clickParam, setClickParam] = useState("")

  const handleGetLink = async () => {
    // If we already have the link, just show the dialog
    if (trackingLink) {
      setOpen(true)
      return
    }
    
    setLoading(true)
    try {
      const result = await getTrackingLink(offerId)
      setTrackingLink(result.trackingLink)
      setOpen(true) // Auto popup after getting link
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to get tracking link")
    } finally {
      setLoading(false)
    }
  }

  // Build final link with sub IDs — always return an absolute URL so users get
  // a complete, shareable link (the stored link may be a relative path when
  // NEXT_PUBLIC_APP_URL is not configured).
  const buildFinalLink = () => {
    if (!trackingLink) return ""

    // Resolve a full absolute URL. Relative paths are resolved against the
    // current site origin (available in the browser).
    let absolute = trackingLink
    if (trackingLink.startsWith('/')) {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : ''
      absolute = `${origin}${trackingLink}`
    }

    const add = (u: URL) => {
      const own = clickParam.trim()
      if (own) u.searchParams.set("click_id", own)
      subIds.forEach((subId, index) => {
        if (subId.trim()) u.searchParams.set(`sub${index + 1}`, subId.trim())
      })
    }
    try {
      const url = new URL(absolute)
      add(url)
      // Keep tracker macros like {clickid} readable instead of %7Bclickid%7D.
      return url.toString().replace(/%7B/gi, "{").replace(/%7D/gi, "}").replace(/%5B/gi, "[").replace(/%5D/gi, "]")
    } catch {
      return absolute
    }
  }

  const finalLink = buildFinalLink()

  const copyToClipboard = async () => {
    if (!finalLink) return
    try {
      await navigator.clipboard.writeText(finalLink)
      setCopied(true)
      toast.success("Tracking link copied to clipboard!")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Failed to copy")
    }
  }

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"
  const shareLink = async () => {
    if (!finalLink || !canShare) return
    try {
      await navigator.share({ title: offerName, url: finalLink })
    } catch {
      /* user cancelled */
    }
  }

  const payoutValue = payout != null && payout !== "" ? Number(payout) : null
  const filledSubIds = subIds.filter((v) => v.trim()).length + (clickParam.trim() ? 1 : 0)

  const updateSubId = (index: number, value: string) => {
    const newSubIds = [...subIds]
    newSubIds[index] = value
    setSubIds(newSubIds)
  }

  const clearSubId = (index: number) => {
    const newSubIds = [...subIds]
    newSubIds[index] = ""
    setSubIds(newSubIds)
  }

  return (
    <>
      <Button
        size={compact ? "sm" : "default"}
        variant={existingLink ? "outline" : "default"}
        className={compact ? "min-w-[92px]" : "w-full"}
        onClick={handleGetLink}
        disabled={loading}
      >
        {loading ? (
          <span aria-label="Loading" className="h-4 w-4 animate-spin rounded-full border border-current/30 border-t-current" />
        ) : existingLink ? (
          "Your link"
        ) : (
          "Get link"
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 overflow-hidden rounded-2xl border-0 p-0 sm:max-w-lg">
          <div className="portal-glow relative bg-ink px-6 pb-6 pt-7 text-white">
            <DialogHeader className="text-left">
              <div className="flex items-center gap-4">
                <OfferIcon src={offerImage} name={offerName} className="h-14 w-14 shrink-0 rounded-2xl text-lg ring-4 ring-white/10" />
                <div className="min-w-0">
                  <DialogTitle className="truncate text-[20px] font-semibold tracking-[-0.02em] text-white">{offerName}</DialogTitle>
                  <DialogDescription className="mt-0.5 text-[13px] text-white/60">
                    {category ? `${category.charAt(0).toUpperCase()}${category.slice(1)} · ` : ""}Offer #{offerId}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            {payoutValue != null && Number.isFinite(payoutValue) && (
              <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-inset ring-white/10">
                <span className="text-[13px] text-white/60">Payout per conversion</span>
                <span className="text-[20px] font-semibold tabular-nums">{formatMoney(payoutValue)}</span>
              </div>
            )}
          </div>

          <div className="space-y-5 px-6 pb-6 pt-5">
            <div>
              <Label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Link2 className="h-4 w-4 text-oz-brand-text" />
                Your tracking link
              </Label>
              <div className="mt-2 flex items-stretch gap-2">
                <div className="min-w-0 flex-1 rounded-2xl bg-canvas px-4 py-3 ring-1 ring-inset ring-ink/[0.08]">
                  <p className="break-all font-mono text-[12px] leading-relaxed text-ink">{finalLink || "Generating..."}</p>
                </div>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={copyToClipboard}
                  aria-label="Copy tracking link"
                  className="h-auto w-12 shrink-0 rounded-2xl border-ink/10"
                >
                  {copied ? <Check className="h-4 w-4 text-oz-good" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="rounded-2xl ring-1 ring-inset ring-ink/[0.08]">
              <button
                type="button"
                onClick={() => setShowSubIds((v) => !v)}
                aria-expanded={showSubIds}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span>
                  <span className="block text-[14px] font-semibold text-ink">Click ID & Sub IDs {filledSubIds > 0 && <span className="ml-1 rounded-full bg-oz-brand-soft px-2 py-0.5 text-[11px] text-oz-brand-ink">{filledSubIds} added</span>}</span>
                  <span className="block text-[12px] text-muted-foreground">Track sources, campaigns or placements</span>
                </span>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition ${showSubIds ? "rotate-180" : ""}`} />
              </button>
              {showSubIds && (
                <div className="border-t border-ink/[0.06] px-4 pb-4 pt-3">
                  <p className="text-[12px] leading-relaxed text-muted-foreground">
                    All of these come back to you in your conversions and postback: your click ID as{" "}
                    <code className="font-mono">{"{click_id}"}</code>, Sub IDs as <code className="font-mono">{"{sub1}"}</code> to{" "}
                    <code className="font-mono">{"{sub5}"}</code>. Tracker macros like <code className="font-mono">{"{clickid}"}</code> work too.
                  </p>
                  <div className="mt-3">
                    <Input
                      placeholder="Your click ID, e.g. {clickid}"
                      value={clickParam}
                      onChange={(e) => setClickParam(e.target.value)}
                      aria-label="Your click ID"
                      className="h-11 rounded-xl bg-oz-surface font-mono text-sm"
                    />
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {subIds.map((subId, index) => (
                      <div key={index} className="relative">
                        <Input
                          placeholder={`Sub ID ${index + 1}`}
                          value={subId}
                          onChange={(e) => updateSubId(index, e.target.value)}
                          aria-label={`Sub ID ${index + 1}`}
                          className="h-11 rounded-xl bg-oz-surface pr-9 text-sm"
                        />
                        {subId && (
                          <button
                            type="button"
                            onClick={() => clearSubId(index)}
                            aria-label={`Clear sub ID ${index + 1}`}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-ink"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <Button onClick={copyToClipboard} className="h-12 rounded-full bg-brand-600 text-[15px] font-semibold text-white hover:bg-brand-500">
                {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
                {copied ? "Copied" : "Copy link"}
              </Button>
              {finalLink && (
                <Button asChild variant="outline" className="h-12 rounded-full px-5">
                  <a href={finalLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1 h-4 w-4" />
                    Test
                  </a>
                </Button>
              )}
              {canShare && (
                <Button variant="outline" onClick={shareLink} className="h-12 rounded-full px-5">
                  <Share2 className="mr-1 h-4 w-4" />
                  Share
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
