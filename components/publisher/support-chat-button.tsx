"use client"

import { useState } from "react"
import { MessageCircle, X, ExternalLink } from "lucide-react"

// Live support chat destination (Microsoft Teams)
const SUPPORT_CHAT_URL = "https://teams.live.com/l/invite/FEAJrsXL_mVnN_2Zg?v=g1"

export function SupportChatButton() {
  const [open, setOpen] = useState(false)

  const openChat = () => {
    window.open(SUPPORT_CHAT_URL, "_blank", "noopener,noreferrer")
    setOpen(false)
  }

  return (
    <div className="fixed bottom-5 right-5 z-[60] hidden flex-col items-end gap-3 lg:flex">
      {/* Popover card */}
      {open && (
        <div className="w-72 overflow-hidden rounded-3xl border border-border bg-background shadow-xl">
          <div className="flex items-center justify-between bg-gradient-to-br from-brand-400 to-brand-600 px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-white" />
              <span className="text-sm font-semibold text-white">Live Support</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close support"
              className="rounded-full p-1 text-white/90 transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Need help with offers, tracking, or payouts? Chat with our support team on Microsoft Teams.
            </p>
            <button
              onClick={openChat}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-400 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Start Chat
              <ExternalLink className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating trigger */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Open live support"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  )
}
