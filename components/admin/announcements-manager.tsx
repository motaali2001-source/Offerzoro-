"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Eye, EyeOff, Loader2, Megaphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { createAnnouncement, setAnnouncementActive } from "@/app/actions/announcements"
import type { Announcement } from "@/lib/ops/announcements"
import { cn } from "@/lib/utils"

const TONE = {
  info: { label: "News", cls: "border-[#8B6CFF]/40 bg-[#8B6CFF]/[0.1] text-[#CBC0FF]" },
  success: { label: "Good news", cls: "border-[#4BE3B0]/30 bg-[#4BE3B0]/[0.12] text-[#4BE3B0]" },
  warning: { label: "Important", cls: "border-[#FFC857]/30 bg-[#FFC857]/[0.12] text-[#FFC857]" },
} as const

export function AnnouncementsManager({ initial, canEdit, autoFocus }: { initial: Announcement[]; canEdit: boolean; autoFocus?: boolean }) {
  const router = useRouter()
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [tone, setTone] = useState<keyof typeof TONE>("info")
  const [audience, setAudience] = useState<"all" | "active">("active")
  const [days, setDays] = useState("14")
  const [busy, start] = useTransition()

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {canEdit && (
        <Panel icon={Megaphone} title="New announcement" description="Shows on every publisher's home page and in their bell.">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await createAnnouncement({ title, body, tone, audience, days: days ? Number(days) : null })
                if ("error" in res) return void toast.error(res.error)
                toast.success("Announcement posted")
                setTitle("")
                setBody("")
                router.refresh()
              })
            }}
          >
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. New gaming offers this week" autoFocus={autoFocus} />
            <Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What publishers should know" />
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(TONE) as (keyof typeof TONE)[]).map((t) => (
                <button key={t} type="button" onClick={() => setTone(t)} className={cn("rounded-lg border px-3 py-1.5 text-[12.5px] font-medium", tone === t ? TONE[t].cls : "border-white/[0.1] text-[#CFCDE0]")}>
                  {TONE[t].label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#CFCDE0]">
              <select value={audience} onChange={(e) => setAudience(e.target.value as "all" | "active")} className="h-9 rounded-lg border border-white/[0.1] bg-[#0C0C12] px-2.5">
                <option value="active">Approved publishers</option>
                <option value="all">Everyone, including pending</option>
              </select>
              <label className="flex items-center gap-2">
                Ends after
                <Input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} className="h-9 w-20" />
                days
              </label>
            </div>
            {(title || body) && (
              <div className={cn("rounded-xl border px-4 py-3", TONE[tone].cls)}>
                <p className="text-[14px] font-semibold">{title || "Title"}</p>
                <p className="mt-0.5 whitespace-pre-wrap text-[13px] opacity-80">{body || "Message"}</p>
              </div>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Megaphone />} Post announcement
            </Button>
          </form>
        </Panel>
      )}
      <Panel title="Posted" bodyClassName="px-0 pb-1">
        {initial.length === 0 ? (
          <EmptyState icon={Megaphone} title="No announcements yet" description="Tell publishers about new offers, payout changes or holidays." />
        ) : (
          <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
            {initial.map((a) => {
              const expired = a.expiresAt && new Date(a.expiresAt).getTime() < Date.now()
              const live = a.active && !expired
              return (
                <li key={a.id} className={cn("flex items-start gap-3 px-5 py-3", !live && "opacity-60")}>
                  <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", live ? "bg-[#4BE3B0]" : "bg-white/[0.2]")} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-[#ECEBF5]">{a.title}</span>
                    <span className="line-clamp-2 text-[13px] text-[#A3A1B5]">{a.body}</span>
                    <span className="mt-1 block text-[12px] text-[#8A889C]">
                      {TONE[a.tone].label} · {a.audience === "active" ? "Approved publishers" : "Everyone"} · {a.createdBy ?? "Admin"} ·{" "}
                      {new Date(a.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      {a.expiresAt ? ` · ${expired ? "ended" : "ends"} ${new Date(a.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}
                    </span>
                  </span>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        start(async () => {
                          const res = await setAnnouncementActive(a.id, !a.active)
                          if ("error" in res) return void toast.error(res.error)
                          router.refresh()
                        })
                      }
                    >
                      {a.active ? <EyeOff /> : <Eye />} {a.active ? "Take down" : "Show again"}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
    </div>
  )
}
