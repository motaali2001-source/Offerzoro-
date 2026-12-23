"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, ImagePlus, Link2, Loader2, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getTrafficIconOffer, saveTrafficIconOffer, type TrafficIconOfferInput } from "@/app/actions/trafficicon-offers"
import { OFFER_CATEGORIES } from "@/lib/networks/labels"
import { cn } from "@/lib/utils"

type Goal = { id: string; name: string; payout: string }
type Form = Omit<Required<TrafficIconOfferInput>, "goals" | "payout" | "devices"> & { payout: string; goals: Goal[]; devices: string[]; perGoal: boolean }

const EMPTY: Form = {
  url: "",
  externalId: "",
  name: "",
  description: "",
  image: "",
  previewUrl: "",
  category: "Apps",
  payoutType: "cpa",
  payout: "",
  goals: [
    { id: "1", name: "", payout: "" },
    { id: "2", name: "", payout: "" },
  ],
  countries: "",
  devices: [],
  status: "active",
  perGoal: false,
}

const field = "h-10 w-full rounded-lg border border-white/[0.1] bg-[#0C0C12] px-3 text-[13.5px] outline-none focus:border-[#8B6CFF]"
const DEVICES = [
  ["android", "Android"],
  ["ios", "iPhone / iPad"],
  ["desktop", "Desktop"],
] as const

function offerIdOf(link: string): string | null {
  try {
    const u = new URL(link.trim())
    return u.searchParams.get("offer_id") ?? u.searchParams.get("offerid")
  } catch {
    return null
  }
}

function Field({ label, hint, children, className, group }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; group?: boolean }) {
  const Tag = group ? "div" : "label"
  return (
    <Tag className={cn("block space-y-1.5", className)} {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="block text-[13px] font-semibold text-[#ECEBF5]">{label}</span>
      {children}
      {hint && <span className="block text-[12px] leading-relaxed text-[#A3A1B5]">{hint}</span>}
    </Tag>
  )
}

/** Add or edit a Traffic Icon offer by hand (no API key needed). */
export function TrafficIconOfferDialog({ open, onOpenChange, offerId, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; offerId?: number | null; onSaved?: () => void }) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, start] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }))
    setError(null)
  }

  useEffect(() => {
    if (!open) return
    setError(null)
    if (!offerId) {
      setForm(EMPTY)
      return
    }
    setLoading(true)
    getTrafficIconOffer(offerId)
      .then((o) => {
        if (!o) {
          setError("That offer wasn't found.")
          return
        }
        const perGoal = o.goals.length > 1
        setForm({ ...o, perGoal, goals: perGoal ? o.goals : EMPTY.goals, status: o.status === "paused" ? "paused" : "active" })
      })
      .catch(() => setError("Couldn't load the offer."))
      .finally(() => setLoading(false))
  }, [open, offerId])

  const total = form.perGoal ? form.goals.reduce((t, g) => t + (Number(g.payout) || 0), 0) : Number(form.payout) || 0
  const linkId = offerIdOf(form.url)

  async function upload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) return void toast.error("Use a JPEG, PNG, WebP or GIF image.")
    if (file.size > 5 * 1024 * 1024) return void toast.error("The image can be at most 5 MB.")
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Upload failed")
      set({ image: data.url })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setUploading(false)
    }
  }

  function save() {
    start(async () => {
      const input: TrafficIconOfferInput = {
        ...form,
        payout: form.perGoal ? "" : form.payout,
        goals: form.perGoal ? form.goals : [],
      }
      const r = await saveTrafficIconOffer(input, offerId ?? undefined)
      if (!r.ok) return setError(r.message)
      toast.success(r.message)
      onOpenChange(false)
      onSaved?.()
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-[calc(100%-1.5rem)] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{offerId ? "Edit Traffic Icon offer" : "Add a Traffic Icon offer"}</DialogTitle>
          <DialogDescription>
            Copy the details from the offer&apos;s page in your Traffic Icon account. Publishers get it like any network offer, with your margin taken off the payout.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#8A889C]" />
          </div>
        ) : (
          <div className="space-y-4">
            <Field
              label="Tracking link"
              hint={
                linkId ? (
                  <span className="flex items-center gap-1 text-[#4BE3B0]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Offer ID {linkId} found. OfferZoro adds its click ID as sub1 on every click.
                  </span>
                ) : (
                  "Traffic Icon → Offers → this offer → Tracking link, e.g. https://…/click?pid=123&offer_id=456. OfferZoro adds its click ID as sub1 on every click."
                )
              }
            >
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8A889C]" />
                <input
                  className={cn(field, "pl-9 font-mono text-[12.5px]")}
                  value={form.url}
                  onChange={(e) => {
                    const url = e.target.value
                    const id = offerIdOf(url)
                    set({ url, ...(id && (!form.externalId || form.externalId === offerIdOf(form.url)) ? { externalId: id } : {}) })
                  }}
                  placeholder="https://…/click?pid=…&offer_id=…"
                  autoFocus={!offerId}
                />
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Traffic Icon offer ID">
                <input className={field} value={form.externalId} onChange={(e) => set({ externalId: e.target.value.trim() })} placeholder="e.g. 456" />
              </Field>
              <Field label="Status" group>
                <div className="flex h-10 rounded-lg border border-white/[0.1] bg-[#0C0C12] p-0.5">
                  {(["active", "paused"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => set({ status: s })}
                      className={cn("flex-1 rounded-md text-[13px] font-semibold", form.status === s ? "bg-[#8B6CFF] text-white" : "text-[#A3A1B5] hover:text-[#ECEBF5]")}
                    >
                      {s === "active" ? "Live" : "Paused"}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <Field label="Offer name">
              <input className={field} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Royal Match – reach level 20" />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <select className={field} value={form.category} onChange={(e) => set({ category: e.target.value })}>
                  {OFFER_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Type">
                <select className={field} value={form.payoutType} onChange={(e) => set({ payoutType: e.target.value })}>
                  <option value="cpa">CPA (action)</option>
                  <option value="cpi">CPI (install)</option>
                  <option value="cpl">CPL (sign-up)</option>
                  <option value="cpe">CPE (in-app events)</option>
                  <option value="cps">CPS (sale)</option>
                </select>
              </Field>
            </div>

            <div className="rounded-xl border border-white/[0.09] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[#ECEBF5]">What Traffic Icon pays you (USD)</p>
                <label className="flex items-center gap-2 text-[12.5px] text-[#CFCDE0]">
                  <input type="checkbox" checked={form.perGoal} onChange={(e) => set({ perGoal: e.target.checked, payoutType: e.target.checked ? "cpe" : form.payoutType })} className="h-4 w-4 accent-[#B9A9FF]" />
                  Pays per goal
                </label>
              </div>
              {!form.perGoal ? (
                <div className="relative mt-2.5 w-40">
                  <span className="pointer-events-none absolute left-3 top-2.5 text-[13.5px] text-[#8A889C]">$</span>
                  <input className={cn(field, "pl-6 tabular-nums")} inputMode="decimal" aria-label="Payout in USD" value={form.payout} onChange={(e) => set({ payout: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="2.50" />
                </div>
              ) : (
                <div className="mt-2.5 space-y-2">
                  <div className="grid grid-cols-[72px_1fr_96px_32px] gap-2 text-[11.5px] font-medium text-[#8A889C]">
                    <span>Goal ID</span>
                    <span>What the user does</span>
                    <span>Payout</span>
                    <span />
                  </div>
                  {form.goals.map((g, i) => (
                    <div key={i} className="grid grid-cols-[72px_1fr_96px_32px] gap-2">
                      <input
                        className={cn(field, "px-2 font-mono text-[12.5px]")}
                        value={g.id}
                        onChange={(e) => set({ goals: form.goals.map((x, j) => (j === i ? { ...x, id: e.target.value.trim() } : x)) })}
                        aria-label={`Goal ${i + 1} ID`}
                      />
                      <input
                        className={field}
                        value={g.name}
                        onChange={(e) => set({ goals: form.goals.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                        placeholder={i === 0 ? "Install and open" : "Reach level 10"}
                        aria-label={`Goal ${i + 1} name`}
                      />
                      <input
                        className={cn(field, "px-2 tabular-nums")}
                        inputMode="decimal"
                        value={g.payout}
                        onChange={(e) => set({ goals: form.goals.map((x, j) => (j === i ? { ...x, payout: e.target.value.replace(/[^0-9.]/g, "") } : x)) })}
                        placeholder="$0.50"
                        aria-label={`Goal ${i + 1} payout`}
                      />
                      <button
                        type="button"
                        disabled={form.goals.length <= 2}
                        onClick={() => set({ goals: form.goals.filter((_, j) => j !== i) })}
                        className="flex h-10 items-center justify-center rounded-lg text-[#8A889C] hover:bg-[#FF8A80]/[0.12] hover:text-[#FF8A80] disabled:opacity-30"
                        aria-label={`Remove goal ${i + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => set({ goals: [...form.goals, { id: String(form.goals.length + 1), name: "", payout: "" }] })}
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#B9A9FF]"
                    >
                      <Plus className="h-4 w-4" /> Add goal
                    </button>
                    <span className="text-[13px] text-[#A3A1B5]">
                      Total <b className="tabular-nums text-[#ECEBF5]">${total.toFixed(2)}</b>
                    </span>
                  </div>
                  <p className="text-[12px] leading-relaxed text-[#A3A1B5]">Goal ID is the goal value Traffic Icon sends back in the postback ({"{goal}"}), usually 1, 2, 3…</p>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Countries" hint="2-letter codes. Blank = every country.">
                <input className={field} value={form.countries} onChange={(e) => set({ countries: e.target.value.toUpperCase() })} placeholder="US, GB, CA" />
              </Field>
              <Field label="Devices" hint="None ticked = every device." group>
                <div className="flex flex-wrap gap-1.5">
                  {DEVICES.map(([k, label]) => {
                    const on = form.devices.includes(k)
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => set({ devices: on ? form.devices.filter((d) => d !== k) : [...form.devices, k] })}
                        className={cn("h-10 rounded-lg border px-3 text-[13px] font-medium", on ? "border-[#8B6CFF] bg-[#8B6CFF]/[0.12] text-[#CBC0FF]" : "border-white/[0.1] bg-[#0C0C12] text-[#CFCDE0]")}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </Field>
            </div>

            <Field label="Image" hint="The offer's icon or banner. Paste its link or upload one." group>
              <div className="flex gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/[0.1] bg-white/[0.03]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {form.image ? <img src={form.image} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-4 w-4 text-[#8A889C]" />}
                </span>
                <input className={field} value={form.image} onChange={(e) => set({ image: e.target.value.trim() })} placeholder="https://…/icon.png" />
                <Button type="button" variant="outline" className="h-10 shrink-0" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />} Upload
                </Button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </div>
            </Field>

            <Field label="Store or preview link" hint="Optional. Google Play / App Store page, so publishers can check the offer.">
              <input className={field} value={form.previewUrl} onChange={(e) => set({ previewUrl: e.target.value.trim() })} placeholder="https://play.google.com/store/apps/details?id=…" />
            </Field>

            <Field label="Description and rules" hint="What the user has to do, and Traffic Icon's rules (e.g. new users only, no VPN). Shown to publishers and on walls.">
              <Textarea rows={4} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder={"Install the app and reach level 20 within 7 days.\nNew users only. No VPN."} />
            </Field>

            {error && <p className="rounded-xl bg-[#FF8A80]/[0.12] px-3.5 py-2.5 text-[13px] text-[#FF8A80] ring-1 ring-inset ring-[#FF8A80]/30">{error}</p>}
          </div>
        )}

        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className="text-[12.5px] text-[#A3A1B5]">{total > 0 ? `You get $${total.toFixed(2)} per conversion` : ""}</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving || loading || !form.url || !form.name}>
              {saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} {offerId ? "Save" : "Add offer"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** "Add Traffic Icon offer" button with its dialog. */
export function AddTrafficIconOffer({ onSaved, size, variant = "default", label = "Add Traffic Icon offer" }: { onSaved?: () => void; size?: "sm" | "default"; variant?: "default" | "outline"; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size={size} variant={variant} onClick={() => setOpen(true)}>
        <Plus /> {label}
      </Button>
      {open && <TrafficIconOfferDialog open onOpenChange={setOpen} onSaved={onSaved} />}
    </>
  )
}
