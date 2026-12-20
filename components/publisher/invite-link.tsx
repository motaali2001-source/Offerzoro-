"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Check, Copy, Mail, MessageCircle, Send, Share2 } from "lucide-react"
import { cn } from "@/lib/utils"

/** The invite link with copy and share buttons. */
export function InviteLink({ link, rate, compact = false }: { link: string; rate: number; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const text = `I earn with OfferZoro: offers and offerwalls for your site, app or channel, paid on time. Join with my link:`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast.success("Invite link copied")
      setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.")
    }
  }
  const share = [
    { label: "WhatsApp", icon: MessageCircle, href: `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}` },
    { label: "Telegram", icon: Send, href: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}` },
    { label: "X", icon: Share2, href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}` },
    { label: "Email", icon: Mail, href: `mailto:?subject=${encodeURIComponent("Join me on OfferZoro")}&body=${encodeURIComponent(`${text}\n\n${link}`)}` },
  ]
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-2xl border border-oz-ink/[0.1] bg-[rgb(var(--pz-shade)/calc(var(--pz-k)*0.3))] p-1.5 pl-4">
        <code className="min-w-0 flex-1 truncate font-mono text-[14.5px] text-oz-ink">{link}</code>
        <button
          type="button"
          onClick={copy}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-oz-ink px-4 text-[14.5px] font-semibold text-oz-on-ink transition hover:bg-oz-ink/90"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {!compact && (
        <div className="flex flex-wrap gap-2">
          {share.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-oz-ink/[0.1] bg-oz-ink/[0.04] px-3.5 py-2 text-[14px] font-medium text-oz-body transition-colors hover:border-oz-ink/25 hover:text-oz-ink"
            >
              <s.icon className="h-4 w-4" /> {s.label}
            </a>
          ))}
          <button
            type="button"
            onClick={async () => {
              if (navigator.share) await navigator.share({ title: "OfferZoro", text, url: link }).catch(() => undefined)
              else copy()
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border border-oz-ink/[0.1] bg-oz-ink/[0.04] px-3.5 py-2 text-[14px] font-medium text-oz-body hover:text-oz-ink sm:hidden",
            )}
          >
            <Share2 className="h-4 w-4" /> More
          </button>
        </div>
      )}
      {!compact && <p className="text-[13.5px] text-oz-faint">You earn {rate}% of what they make. They earn exactly what they would anyway.</p>}
    </div>
  )
}
