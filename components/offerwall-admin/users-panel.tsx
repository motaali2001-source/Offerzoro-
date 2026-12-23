"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Ban, Search, ShieldCheck, ShieldAlert, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmptyState, Panel } from "@/components/shared/ui-kit"
import { LocalTime } from "@/components/shared/local-time"
import {
  blockOfferwallTarget,
  getOfferwallUsers,
  unblockOfferwallTarget,
  type BlockRow,
  type WallUser,
} from "@/app/actions/offerwall-console"

type Filter = "all" | "flagged" | "blocked"

interface Draft {
  kind: "user" | "ip"
  value: string
  wallId: number
  wallName: string | null
  scope: "wall" | "all"
  reason: string
}

const fmtSeconds = (s: number | null) => {
  if (s === null) return "—"
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.round(s / 60)}m`
  if (s < 86400) return `${Math.round(s / 3600)}h`
  return `${Math.round(s / 86400)}d`
}

export function UsersPanel({
  wallId,
  initial,
}: {
  /** Set on a wall's own page; null on the all-walls page. */
  wallId: number | null
  initial: { users: WallUser[]; blocks: BlockRow[] }
}) {
  const [users, setUsers] = useState(initial.users)
  const [blocks, setBlocks] = useState(initial.blocks)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [loading, startLoad] = useTransition()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [manual, setManual] = useState({ kind: "user" as "user" | "ip", value: "" })

  function reload(next: { q?: string; f?: Filter } = {}) {
    const q = next.q ?? query
    const f = next.f ?? filter
    startLoad(async () => {
      try {
        const data = await getOfferwallUsers({ wallId, search: q, filter: f })
        setUsers(data.users)
        setBlocks(data.blocks)
      } catch {
        toast.error("Couldn't load users")
      }
    })
  }

  async function saveBlock() {
    if (!draft) return
    setSaving(true)
    try {
      const res = await blockOfferwallTarget({
        wallId: draft.scope === "all" ? 0 : draft.wallId,
        kind: draft.kind,
        value: draft.value,
        reason: draft.reason,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(`${draft.kind === "ip" ? "IP" : "User"} blocked ${draft.scope === "all" ? "on every wall" : `on ${draft.wallName ?? "this wall"}`}`)
      setDraft(null)
      reload()
    } catch {
      toast.error("Couldn't block")
    } finally {
      setSaving(false)
    }
  }

  async function unblock(id: number) {
    try {
      await unblockOfferwallTarget(id)
      toast.success("Unblocked")
      reload()
    } catch {
      toast.error("Couldn't unblock")
    }
  }

  const flaggedCount = users.filter((u) => u.flags.length).length

  return (
    <div className="space-y-5">
      <Panel
        icon={Users}
        title="Offerwall users"
        description="The people who use the walls, newest first. Flags point at likely fraud; blocking stops new clicks and rejects their conversions."
        bodyClassName="px-0 sm:px-0"
      >
        <div className="flex flex-col gap-2 px-5 pb-3 sm:flex-row sm:items-center sm:px-6">
          <form
            className="relative flex-1"
            onSubmit={(e) => {
              e.preventDefault()
              reload()
            }}
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3A1B5]" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search user ID or IP, then press Enter" className="pl-10" />
          </form>
          <div className="flex gap-1.5">
            {(["all", "flagged", "blocked"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFilter(f)
                  reload({ f })
                }}
                className={`pressable rounded-full px-3.5 py-1.5 text-[13px] font-semibold capitalize ring-1 ring-inset ${
                  filter === f ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10"
                }`}
              >
                {f === "flagged" && filter !== "flagged" && flaggedCount ? `Flagged (${flaggedCount})` : f}
              </button>
            ))}
          </div>
        </div>

        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {users.length === 0 ? (
            <EmptyState icon={Users} title="No users here" description={filter === "all" ? "Users appear after their first offer click." : "Nothing matches this filter."} />
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {users.map((u) => (
                <li key={`${u.wallId}:${u.userId}`} className="px-5 py-3.5 sm:px-6" style={{ contentVisibility: "auto", containIntrinsicSize: "0 96px" }}>
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        u.blocked ? "bg-[#FF8A80]/[0.12] text-[#FF8A80]" : u.flags.length ? "bg-[#FFC857]/[0.12] text-[#FFC857]" : "bg-[#4BE3B0]/[0.12] text-[#4BE3B0]"
                      }`}
                    >
                      {u.blocked ? <Ban className="h-4 w-4" /> : u.flags.length ? <ShieldAlert className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="truncate font-mono text-[13.5px] font-semibold text-[#ECEBF5]">{u.userId}</p>
                        {wallId === null && <span className="text-[12px] text-[#A3A1B5]">on {u.wallName}</span>}
                        {u.blocked && (
                          <span className="rounded-full bg-[#FF8A80]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#FF8A80]">
                            {u.blocked.kind === "ip" ? "IP blocked" : "Blocked"}
                            {u.blocked.scope === "all" ? " everywhere" : ""}
                          </span>
                        )}
                        {u.flags.map((f) => (
                          <span key={f} className="rounded-full bg-[#FFC857]/[0.12] px-2 py-0.5 text-[11.5px] font-semibold text-[#FFC857]">
                            {f}
                          </span>
                        ))}
                      </div>
                      <p className="mt-1 text-[12.5px] text-[#A3A1B5]">
                        {u.conversions.toLocaleString("en-US")} conversion{u.conversions === 1 ? "" : "s"} of {u.clicks.toLocaleString("en-US")} click{u.clicks === 1 ? "" : "s"} · {u.points.toLocaleString("en-US")} points · avg{" "}
                        {fmtSeconds(u.avgSecondsToConvert)} to convert
                      </p>
                      <p className="text-[12.5px] text-[#A3A1B5]">
                        {u.lastIp ?? "No IP"}
                        {u.lastCountry ? ` · ${u.lastCountry}` : ""} · {u.ips} IP{u.ips === 1 ? "" : "s"} · last seen <LocalTime value={u.lastSeen} mode="short" />
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row">
                      {u.blocked ? (
                        <Button size="sm" variant="outline" onClick={() => unblock(u.blocked!.id)}>
                          Unblock
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setDraft({ kind: "user", value: u.userId, wallId: u.wallId, wallName: u.wallName, scope: "wall", reason: u.flags[0] ?? "" })}
                          >
                            Block user
                          </Button>
                          {u.lastIp && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDraft({ kind: "ip", value: u.lastIp!, wallId: u.wallId, wallName: u.wallName, scope: "wall", reason: u.flags[0] ?? "" })}
                            >
                              Block IP
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      <Panel icon={Ban} title="Blocked" description="Blocked users and IPs can't start offers, and any conversion they still send is saved as rejected with nothing paid.">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (!manual.value.trim()) return
            setDraft({ kind: manual.kind, value: manual.value.trim(), wallId: wallId ?? 0, wallName: null, scope: wallId === null ? "all" : "wall", reason: "" })
          }}
        >
          <select
            value={manual.kind}
            onChange={(e) => setManual((m) => ({ ...m, kind: e.target.value as "user" | "ip" }))}
            className="h-11 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 text-[14px]"
            aria-label="What to block"
          >
            <option value="user">User ID</option>
            <option value="ip">IP address</option>
          </select>
          <Input value={manual.value} onChange={(e) => setManual((m) => ({ ...m, value: e.target.value }))} placeholder={manual.kind === "ip" ? "e.g. 203.0.113.7" : "The wall's user ID"} className="flex-1" />
          <Button type="submit" disabled={!manual.value.trim()}>
            Block
          </Button>
        </form>
        {blocks.length === 0 ? (
          <p className="mt-4 text-[13.5px] text-[#A3A1B5]">Nobody is blocked.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {blocks.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-[#ECEBF5]">
                    {b.kind === "ip" ? "IP" : "User"} <span className="font-mono">{b.value}</span>
                  </p>
                  <p className="truncate text-[12px] text-[#A3A1B5]">
                    {b.wallId === 0 ? "Every wall" : b.wallName ?? `Wall #${b.wallId}`} · <LocalTime value={b.createdAt} mode="date" />
                    {b.reason ? ` · ${b.reason}` : ""}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => unblock(b.id)}>
                  Unblock
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Block {draft?.kind === "ip" ? "this IP" : "this user"}?</DialogTitle>
            <DialogDescription>
              <span className="font-mono">{draft?.value}</span> won&apos;t be able to start offers. Conversions they still send are saved as rejected, and no
              money or points are paid.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              {(draft.wallId !== 0 || wallId !== null) && (
                <div className="grid grid-cols-2 gap-2">
                  {(["wall", "all"] as const).map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => setDraft({ ...draft, scope })}
                      className={`rounded-2xl px-3 py-2.5 text-left text-[13.5px] ring-1 ring-inset ${
                        draft.scope === scope ? "bg-[#8B6CFF] text-white ring-white/30" : "bg-[#0C0C12] text-[#ECEBF5] ring-white/10"
                      }`}
                    >
                      <span className="block font-semibold">{scope === "wall" ? "This wall" : "Every wall"}</span>
                      <span className={`block text-[12px] ${draft.scope === scope ? "text-white/60" : "text-[#A3A1B5]"}`}>
                        {scope === "wall" ? draft.wallName ?? "Only here" : "All publishers"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <label className="block">
                <span className="text-[12.5px] font-medium text-[#A3A1B5]">Reason (only you see this)</span>
                <Input value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} placeholder="e.g. VPN farm" className="mt-1" />
              </label>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={saveBlock} disabled={saving}>
              {saving ? "Blocking…" : "Block"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
