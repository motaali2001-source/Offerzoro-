"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Copy, Loader2, Mail, MoreHorizontal, Pencil, RefreshCw, Trash2, UserPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Panel } from "@/components/shared/ui-kit"
import { changeMemberTeam, inviteAdmin, removeMember, renewInvite, revokeInvite, setSupportName, type PendingInvite, type TeamMember } from "@/app/actions/team"
import { TEAM_INFO, TEAMS, type Team } from "@/lib/ops/teams"
import { cn } from "@/lib/utils"

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "A"
}

function seen(iso: string | null) {
  if (!iso) return "Not seen yet"
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 2) return "Active now"
  if (mins < 60) return `Seen ${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `Seen ${h} h ago`
  return `Seen ${new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
}

export function RoleChip({ team, className }: { team: Team; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset", TEAM_INFO[team].tone, className)}>{TEAM_INFO[team].short}</span>
}

function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center gap-2 rounded-xl border border-[#E4E7EE] bg-[#F7F8FA] p-1.5 pl-3">
      <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-[#3D4152]">{link}</span>
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(link).catch(() => null)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
      >
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  )
}

export function InviteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [team, setTeam] = useState<Team>("support")
  const [busy, start] = useTransition()
  const [result, setResult] = useState<{ link: string; emailed: boolean; email: string } | null>(null)

  const close = (v: boolean) => {
    onOpenChange(v)
    if (!v) {
      setTimeout(() => {
        setResult(null)
        setEmail("")
        setTeam("support")
      }, 200)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-[calc(100%-1.5rem)] sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{result ? "Invite ready" : "Invite an admin"}</DialogTitle>
          <DialogDescription>
            {result
              ? result.emailed
                ? `We emailed an invite to ${result.email}. You can also share this link. It works for 7 days.`
                : `The email didn't go out, so share this link with ${result.email} yourself. It works for 7 days.`
              : "They'll get an email with a link to join. Pick what they can do."}
          </DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="space-y-4">
            <CopyLink link={result.link} />
            <Button className="w-full" onClick={() => close(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await inviteAdmin(email, team)
                if ("error" in res) {
                  toast.error(res.error)
                  return
                }
                setResult({ link: res.link, emailed: res.emailed, email: email.trim().toLowerCase() })
                router.refresh()
              })
            }}
          >
            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#3D4152]">Email</span>
              <Input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
            </label>
            <fieldset className="space-y-2">
              <legend className="mb-1.5 text-[13px] font-medium text-[#3D4152]">Role</legend>
              {TEAMS.map((t) => (
                <label
                  key={t}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                    team === t ? "border-[#5B3DF5] bg-[#F7F5FF] ring-1 ring-[#5B3DF5]" : "border-[#E4E7EE] hover:bg-[#F9FAFB]",
                  )}
                >
                  <input type="radio" name="team" value={t} checked={team === t} onChange={() => setTeam(t)} className="mt-1 accent-[#5B3DF5]" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-[14px] font-semibold text-[#0F1222]">
                      {TEAM_INFO[t].label}
                      {t === "owner" && <span className="text-[11.5px] font-medium text-[#C2272D]">Full control</span>}
                    </span>
                    <span className="block text-[12.5px] text-[#5F6479]">{TEAM_INFO[t].description}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Mail />} Send invite
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function TeamManager({ initial }: { initial: { members: TeamMember[]; invites: PendingInvite[] } }) {
  const router = useRouter()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [busy, start] = useTransition()
  const [newLink, setNewLink] = useState<{ id: number; link: string } | null>(null)
  const [renaming, setRenaming] = useState<TeamMember | null>(null)
  const [aliasDraft, setAliasDraft] = useState("")
  const { members, invites } = initial
  const counts = Object.fromEntries(TEAMS.map((t) => [t, members.filter((m) => m.team === t).length])) as Record<Team, number>
  const online = members.filter((m) => m.online && m.available).length

  const act = (fn: () => Promise<{ ok: true } | { error: string }>, success: string) =>
    start(async () => {
      const res = await fn()
      if ("error" in res) toast.error(res.error)
      else {
        toast.success(success)
        router.refresh()
      }
    })

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TEAMS.map((t) => (
          <div key={t} className="rounded-2xl border border-[#E6E8EF] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="flex items-center justify-between">
              <RoleChip team={t} />
              <span className="text-[22px] font-semibold tabular-nums text-[#0F1222]">{counts[t]}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[#5F6479]">{TEAM_INFO[t].description}</p>
          </div>
        ))}
      </div>

      <Panel
        title={`Admins (${members.length})`}
        description={`${online} online for chats right now`}
        action={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus /> Invite admin
          </Button>
        }
        bodyClassName="px-0 pb-1"
      >
        <ul className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
          {members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <span className="relative">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#5B3DF5] to-[#8C70FF] text-[13px] font-semibold text-white">
                  {initials(m.name)}
                </span>
                <span
                  className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white", m.online && m.available ? "bg-[#12B76A]" : m.online ? "bg-[#F79009]" : "bg-[#C5C9D3]")}
                  title={m.online ? (m.available ? "Online" : "Away") : "Offline"}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[14.5px] font-semibold text-[#0F1222]">
                  <span className="truncate">{m.name}</span>
                  {m.isMe && <span className="text-[12px] font-medium text-[#8A8FA3]">(you)</span>}
                </span>
                <span className="block truncate text-[12.5px] text-[#5F6479]">
                  {m.email} · {m.online && !m.available ? "Away" : seen(m.lastSeenAt)} · publishers see <b className="font-medium text-[#0F1222]">{m.supportName}</b>
                </span>
              </span>
              <span className="hidden text-right text-[12.5px] text-[#5F6479] sm:block">
                <b className="font-semibold tabular-nums text-[#0F1222]">{m.openChats}</b> open chat{m.openChats === 1 ? "" : "s"}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="flex items-center gap-1.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#5B3DF5]/40" disabled={busy}>
                    <RoleChip team={m.team} />
                    <MoreHorizontal className="h-4 w-4 text-[#8A8FA3]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem
                    onSelect={() => {
                      setAliasDraft(m.supportName)
                      setRenaming(m)
                    }}
                  >
                    <Pencil className="h-4 w-4" /> Change support name…
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Change role</DropdownMenuLabel>
                  {TEAMS.map((t) => (
                    <DropdownMenuItem key={t} disabled={t === m.team} onSelect={() => act(() => changeMemberTeam(m.userId, t), `${m.name} is now ${TEAM_INFO[t].label}`)}>
                      {t === m.team ? <Check className="h-4 w-4" /> : <span className="w-4" />} {TEAM_INFO[t].label}
                    </DropdownMenuItem>
                  ))}
                  {!m.isMe && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-[#C2272D] focus:text-[#C2272D]"
                        onSelect={() => {
                          if (confirm(`Remove ${m.name} from the admin team? They'll be signed out and lose admin access.`)) {
                            act(() => removeMember(m.userId), `${m.name} was removed`)
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" /> Remove from team
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Pending invites" description="Invites expire after 7 days. A new link replaces the old one." bodyClassName="px-0 pb-1">
        {invites.length === 0 ? (
          <p className="mx-5 mb-4 rounded-xl bg-[#F7F8FA] px-4 py-4 text-center text-[13px] text-[#5F6479]">No pending invites.</p>
        ) : (
          <ul className="divide-y divide-[#EEF0F4] border-t border-[#EEF0F4]">
            {invites.map((i) => (
              <li key={i.id} className="space-y-2 px-5 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F3F7] text-[#5F6479]">
                    <Mail className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-[#0F1222]">{i.email}</span>
                    <span className="block text-[12.5px] text-[#5F6479]">
                      {i.invitedBy ? `Invited by ${i.invitedBy} · ` : ""}
                      {i.expired ? <span className="text-[#C2272D]">Expired</span> : `Expires ${new Date(i.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
                    </span>
                  </span>
                  <RoleChip team={i.team} />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      start(async () => {
                        const res = await renewInvite(i.id)
                        if ("error" in res) return void toast.error(res.error)
                        setNewLink({ id: i.id, link: res.link })
                        toast.success(res.emailed ? "New invite emailed" : "New link ready. Share it yourself.")
                        router.refresh()
                      })
                    }
                  >
                    <RefreshCw /> New link
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => revokeInvite(i.id), "Invite cancelled")} aria-label="Cancel invite">
                    <X />
                  </Button>
                </div>
                {newLink && newLink.id !== i.id ? null : newLink && <CopyLink link={newLink.link} />}
              </li>
            ))}
          </ul>
        )}
        {newLink && !invites.some((i) => i.id === newLink.id) && (
          <div className="px-5 pb-4">
            <CopyLink link={newLink.link} />
          </div>
        )}
      </Panel>

      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />

      <Dialog
        open={!!renaming}
        onOpenChange={(o) => {
          if (!o) setRenaming(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Support name for {renaming?.name}</DialogTitle>
            <DialogDescription>Publishers see this first name in support chat instead of the real name or email. Messages already sent keep the old name.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (!renaming) return
              const who = renaming
              act(async () => {
                const r = await setSupportName(who.userId, aliasDraft)
                if ("error" in r) return r
                setRenaming(null)
                return { ok: true as const }
              }, `Publishers now see ${aliasDraft.trim()}`)
            }}
          >
            <Input value={aliasDraft} onChange={(e) => setAliasDraft(e.target.value)} placeholder="e.g. Luka" maxLength={24} autoFocus aria-label="Support name" />
            <Button type="submit" disabled={busy} className="w-full">
              {busy && <Loader2 className="animate-spin" />} Save
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
