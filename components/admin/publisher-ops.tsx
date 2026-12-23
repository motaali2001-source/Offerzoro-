"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Ban,
  CircleDollarSign,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Tag,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { adjustBalance, getPublisherDetailsForEdit, setPublisherTags, signOutEverywhere, updatePublisherDetails } from "@/app/actions/publisher-ops"
import { setPayoutHoldAction } from "@/app/actions/payouts-admin"
import { noteImpersonation, setPublisherStatus } from "@/app/actions/admin-console"
import { admin } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

export interface OpsPerms {
  manage: boolean
  hold: boolean
  adjust: boolean
  impersonate: boolean
  message: boolean
}

export interface OpsPublisher {
  id: number
  userId: string
  name: string
  email: string
  status: string
  balance?: number
  hold?: boolean
  tags?: string[]
}

export const TAG_SUGGESTIONS = ["vip", "watch", "new", "high volume", "incent", "needs docs"]

export function TagPills({ tags, className }: { tags?: string[]; className?: string }) {
  if (!tags?.length) return null
  return (
    <span className={cn("inline-flex flex-wrap gap-1", className)}>
      {tags.map((t) => (
        <span
          key={t}
          className={cn(
            "rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
            t === "vip" ? "bg-[#8B6CFF]/[0.12] text-[#B9A9FF]" : t === "watch" ? "bg-[#FF8A80]/[0.12] text-[#FF8A80]" : "bg-white/[0.04] text-[#CFCDE0]",
          )}
        >
          {t}
        </span>
      ))}
    </span>
  )
}

function AdjustDialog({ pub, open, onOpenChange }: { pub: OpsPublisher; open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const [direction, setDirection] = useState<"add" | "remove">("add")
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [busy, start] = useTransition()
  const value = Number(amount) * (direction === "add" ? 1 : -1)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Adjust {pub.name}&apos;s balance</DialogTitle>
          <DialogDescription>
            For bonuses or corrections. It&apos;s recorded with your name and reason{typeof pub.balance === "number" ? `; balance now $${pub.balance.toFixed(2)}` : ""}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border border-white/[0.1] p-0.5">
            {(["add", "remove"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                className={cn("rounded-md px-3.5 py-1.5 text-[13px] font-medium", direction === d ? (d === "add" ? "bg-[#047857] text-white" : "bg-[#D93D42] text-white") : "text-[#CFCDE0]")}
              >
                {d === "add" ? "Add money" : "Take money off"}
              </button>
            ))}
          </div>
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-[#CFCDE0]">Amount ($)</span>
            <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-[#CFCDE0]">Reason</span>
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. December top-publisher bonus" />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy || !(Number(amount) > 0) || reason.trim().length < 3}
            onClick={() =>
              start(async () => {
                const res = await adjustBalance(pub.id, value, reason)
                if ("error" in res) return void toast.error(res.error)
                toast.success(`${value > 0 ? "Added" : "Took off"} $${Math.abs(value).toFixed(2)}`)
                setAmount("")
                setReason("")
                onOpenChange(false)
                router.refresh()
              })
            }
          >
            {busy ? <Loader2 className="animate-spin" /> : <CircleDollarSign />} {direction === "add" ? "Add" : "Take off"} {Number(amount) > 0 ? `$${Number(amount).toFixed(2)}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function HoldDialog({ pub, open, onOpenChange }: { pub: OpsPublisher; open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const [reason, setReason] = useState("")
  const [busy, start] = useTransition()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Put {pub.name}&apos;s payouts on hold?</DialogTitle>
          <DialogDescription>Payout runs skip them until you release the hold. They keep earning, and see a note on their Payments page.</DialogDescription>
        </DialogHeader>
        <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (they see it), e.g. Verifying traffic quality" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              start(async () => {
                const res = await setPayoutHoldAction(pub.id, true, reason)
                if ("error" in res) return void toast.error(res.error)
                toast.success("Payouts on hold")
                onOpenChange(false)
                router.refresh()
              })
            }
          >
            {busy ? <Loader2 className="animate-spin" /> : <PauseCircle />} Hold payouts
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TagsDialog({ pub, open, onOpenChange }: { pub: OpsPublisher; open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const [tags, setTags] = useState<string[]>(pub.tags ?? [])
  const [draft, setDraft] = useState("")
  const [busy, start] = useTransition()
  const add = (t: string) => {
    const v = t.trim().toLowerCase()
    if (v && !tags.includes(v) && tags.length < 8) setTags([...tags, v])
    setDraft("")
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Tags for {pub.name}</DialogTitle>
          <DialogDescription>Only admins see tags. Filter the publisher list by them.</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-10 flex-wrap gap-1.5 rounded-xl border border-white/[0.1] p-2">
          {tags.map((t) => (
            <button key={t} type="button" onClick={() => setTags(tags.filter((x) => x !== t))} className="rounded-md bg-[#8B6CFF]/[0.12] px-2 py-1 text-[12.5px] font-medium text-[#B9A9FF] hover:bg-[#8B6CFF]/[0.16]">
              {t} ×
            </button>
          ))}
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault()
                add(draft)
              }
            }}
            placeholder={tags.length ? "" : "Type a tag and press Enter"}
            className="min-w-[120px] flex-1 bg-transparent px-1 text-[13.5px] outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TAG_SUGGESTIONS.filter((t) => !tags.includes(t)).map((t) => (
            <button key={t} type="button" onClick={() => add(t)} className="rounded-md border border-dashed border-white/[0.16] px-2 py-0.5 text-[12px] text-[#A3A1B5] hover:border-[#8B6CFF] hover:text-[#B9A9FF]">
              + {t}
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              start(async () => {
                const res = await setPublisherTags(pub.id, draft.trim() ? [...tags, draft] : tags)
                if ("error" in res) return void toast.error(res.error)
                toast.success("Tags saved")
                onOpenChange(false)
                router.refresh()
              })
            }
          >
            {busy && <Loader2 className="animate-spin" />} Save tags
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Everything an admin can do to one publisher, in one menu (list rows and the publisher page). */
type Details = { name: string; company: string; website: string; country: string; telegram: string; skype: string; whatsapp: string }

function EditDetailsDialog({ pub, open, onOpenChange }: { pub: OpsPublisher; open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const [form, setForm] = useState<Details | null>(null)
  const [busy, start] = useTransition()
  useEffect(() => {
    let live = true
    getPublisherDetailsForEdit(pub.id).then((r) => {
      if (!live) return
      if ("error" in r) {
        toast.error(r.error)
        onOpenChange(false)
      } else setForm(r)
    })
    return () => {
      live = false
    }
  }, [pub.id, onOpenChange])

  const field = (key: keyof Details, label: string, placeholder = "") => (
    <label className="space-y-1.5">
      <span className="block text-[12.5px] font-medium text-[#A3A1B5]">{label}</span>
      <Input value={form?.[key] ?? ""} onChange={(e) => form && setForm({ ...form, [key]: e.target.value })} placeholder={placeholder} disabled={!form} />
    </label>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit {pub.name}</DialogTitle>
          <DialogDescription>Fix their details. They see the change on their profile; it&apos;s noted in the activity log.</DialogDescription>
        </DialogHeader>
        {!form ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-[#A3A1B5]" />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {field("name", "Name")}
            {field("company", "Company")}
            {field("website", "Website", "https://")}
            {field("country", "Country")}
            {field("telegram", "Telegram", "@username")}
            {field("whatsapp", "WhatsApp", "+91…")}
            {field("skype", "Skype")}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!form || busy}
            onClick={() =>
              form &&
              start(async () => {
                const r = await updatePublisherDetails(pub.id, form)
                if ("error" in r) return void toast.error(r.error)
                toast.success("Details saved")
                onOpenChange(false)
                router.refresh()
              })
            }
          >
            {busy && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PublisherOpsMenu({ pub, perms, trigger = "icon", onChanged }: { pub: OpsPublisher; perms: OpsPerms; trigger?: "icon" | "button"; onChanged?: () => void }) {
  const router = useRouter()
  const [dialog, setDialog] = useState<"adjust" | "hold" | "tags" | "edit" | null>(null)
  const [busy, start] = useTransition()

  const done = (msg: string) => {
    toast.success(msg)
    onChanged?.()
    router.refresh()
  }

  const closeDialog = useCallback((v: boolean) => {
    if (!v) setDialog(null)
  }, [])

  const status = (next: "active" | "suspended") =>
    start(async () => {
      const res = await setPublisherStatus(pub.id, next)
      if ("error" in res) return void toast.error(res.error)
      done(next === "active" ? `${pub.name} is active` : `${pub.name} is suspended`)
    })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {trigger === "icon" ? (
            <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${pub.name}`} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
            </Button>
          ) : (
            <Button variant="outline" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />} More
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="truncate">{pub.name}</DropdownMenuLabel>
          <DropdownMenuItem asChild>
            <Link href={`/dashboard/affiliates/${pub.id}`}>
              <ExternalLink className="h-4 w-4" /> Open publisher page
            </Link>
          </DropdownMenuItem>
          {perms.message && (
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/support?new=1&publisher=${pub.id}`}>
                <MessageSquare className="h-4 w-4" /> Send a message
              </Link>
            </DropdownMenuItem>
          )}
          {perms.impersonate && pub.userId && (
            <DropdownMenuItem
              onSelect={() =>
                start(async () => {
                  const noted = await noteImpersonation(pub.id)
                  if ("error" in noted) return void toast.error(noted.error)
                  const { error } = await admin.impersonateUser({ userId: pub.userId })
                  if (error) return void toast.error(error.message || "Couldn't sign in as them")
                  window.location.href = "/publisher"
                })
              }
            >
              <LogIn className="h-4 w-4" /> Login as publisher
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={async () => {
              await navigator.clipboard.writeText(pub.email).catch(() => null)
              toast.success("Email copied")
            }}
          >
            <Copy className="h-4 w-4" /> Copy email
          </DropdownMenuItem>
          {(perms.adjust || perms.hold) && <DropdownMenuSeparator />}
          {perms.adjust && (
            <DropdownMenuItem onSelect={() => setDialog("adjust")}>
              <CircleDollarSign className="h-4 w-4" /> Adjust balance…
            </DropdownMenuItem>
          )}
          {perms.adjust && (
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/invoices?publisher=${pub.id}&new=1`}>
                <FileText className="h-4 w-4" /> Make an invoice…
              </Link>
            </DropdownMenuItem>
          )}
          {perms.adjust && (
            <DropdownMenuItem asChild>
              <Link href={`/dashboard/invoices?publisher=${pub.id}`}>
                <FileText className="h-4 w-4" /> Invoices
              </Link>
            </DropdownMenuItem>
          )}
          {perms.hold &&
            (pub.hold ? (
              <DropdownMenuItem
                onSelect={() =>
                  start(async () => {
                    const res = await setPayoutHoldAction(pub.id, false, "")
                    if ("error" in res) return void toast.error(res.error)
                    done("Payout hold released")
                  })
                }
              >
                <PlayCircle className="h-4 w-4" /> Release payout hold
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setDialog("hold")}>
                <PauseCircle className="h-4 w-4" /> Hold payouts…
              </DropdownMenuItem>
            ))}
          {perms.manage && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setDialog("edit")}>
                <Pencil className="h-4 w-4" /> Edit details…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDialog("tags")}>
                <Tag className="h-4 w-4" /> Tags…
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() =>
                  start(async () => {
                    const res = await signOutEverywhere(pub.id)
                    if ("error" in res) return void toast.error(res.error)
                    done(`${pub.name} was signed out everywhere`)
                  })
                }
              >
                <LogOut className="h-4 w-4" /> Sign out everywhere
              </DropdownMenuItem>
              {pub.status === "active" ? (
                <DropdownMenuItem
                  className="text-[#FF8A80] focus:text-[#FF8A80]"
                  onSelect={() => {
                    if (confirm(`Suspend ${pub.name}? They can't use the panel and their links stop paying until reactivated.`)) status("suspended")
                  }}
                >
                  <Ban className="h-4 w-4" /> Suspend
                </DropdownMenuItem>
              ) : (
                pub.status !== "pending" && (
                  <DropdownMenuItem onSelect={() => status("active")}>
                    <PlayCircle className="h-4 w-4" /> Reactivate
                  </DropdownMenuItem>
                )
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "adjust" && <AdjustDialog pub={pub} open onOpenChange={(v) => !v && setDialog(null)} />}
      {dialog === "hold" && <HoldDialog pub={pub} open onOpenChange={(v) => !v && setDialog(null)} />}
      {dialog === "tags" && <TagsDialog pub={pub} open onOpenChange={(v) => !v && setDialog(null)} />}
      {dialog === "edit" && <EditDetailsDialog pub={pub} open onOpenChange={closeDialog} />}
    </>
  )
}

/** Internal note on a publisher (admins only). */
export function AdminNoteEditor({ affiliateId, initial, canEdit }: { affiliateId: number; initial: string | null; canEdit: boolean }) {
  const router = useRouter()
  const [note, setNote] = useState(initial ?? "")
  const [busy, start] = useTransition()
  const dirty = note.trim() !== (initial ?? "").trim()
  return (
    <div className="space-y-2">
      <Textarea
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        disabled={!canEdit}
        placeholder={canEdit ? "Anything the team should know: deals, warnings, contacts…" : "No note"}
        className="text-[13.5px]"
      />
      {canEdit && dirty && (
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              start(async () => {
                const { setAdminNote } = await import("@/app/actions/publisher-ops")
                const res = await setAdminNote(affiliateId, note)
                if ("error" in res) return void toast.error(res.error)
                toast.success("Note saved")
                router.refresh()
              })
            }
          >
            {busy && <Loader2 className="animate-spin" />} Save note
          </Button>
        </div>
      )}
    </div>
  )
}
