"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Panel } from "@/components/shared/ui-kit"
import { updateOfferwallSettings, type WallDetail } from "@/app/actions/offerwall-console"

import { REWARD_MACROS as REWARD_MACRO_DOCS } from "@/lib/postback/macros"
const REWARD_MACROS = REWARD_MACRO_DOCS.map((m) => m.token)

export function WallSettingsForm({ wall }: { wall: WallDetail["wall"] }) {
  const router = useRouter()
  const [form, setForm] = useState({
    name: wall.name,
    isActive: wall.isActive,
    pointsPerDollar: String(wall.pointsPerDollar),
    currencyName: wall.currencyName,
    publisherCutPercent: String(wall.publisherCutPercent),
    userPayoutPercent: String(wall.userPayoutPercent),
    postbackUrl: wall.postbackUrl ?? "",
    primaryColor: wall.primaryColor,
    theme: wall.theme,
  })
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const points = Number(form.pointsPerDollar) || 0
  const share = Number(form.userPayoutPercent) || 0
  const example = Math.round(1 * (share / 100) * points)

  async function save() {
    setSaving(true)
    try {
      const res = await updateOfferwallSettings(wall.id, {
        name: form.name,
        isActive: form.isActive,
        pointsPerDollar: Number(form.pointsPerDollar),
        currencyName: form.currencyName,
        publisherCutPercent: Number(form.publisherCutPercent),
        userPayoutPercent: Number(form.userPayoutPercent),
        postbackUrl: form.postbackUrl,
        primaryColor: form.primaryColor,
        theme: form.theme,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success("Saved")
      router.refresh()
    } catch {
      toast.error("Couldn't save")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title="Wall settings" description="You can change any of these on the publisher's behalf. They see the change straight away.">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] px-4 py-3">
          <div>
            <p className="text-[14px] font-semibold text-[#ECEBF5]">{form.isActive ? "Live" : "Paused"}</p>
            <p className="text-[12.5px] text-[#A3A1B5]">A paused wall shows no offers to its users.</p>
          </div>
          <Switch checked={form.isActive} onCheckedChange={(v) => set("isActive", v)} aria-label="Wall is live" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Currency name" hint="What users collect, e.g. Coins">
            <Input value={form.currencyName} onChange={(e) => set("currencyName", e.target.value)} />
          </Field>
          <Field label="Points per $1">
            <Input type="number" min={1} value={form.pointsPerDollar} onChange={(e) => set("pointsPerDollar", e.target.value)} />
          </Field>
          <Field label="User share %" hint={`Of what the publisher earns. $1 earned = ${example.toLocaleString("en-US")} ${form.currencyName || "points"} for the user.`}>
            <Input type="number" min={0} max={100} step="0.5" value={form.userPayoutPercent} onChange={(e) => set("userPayoutPercent", e.target.value)} />
          </Field>
          <Field label="Extra platform cut % on this wall" hint="Taken on top of the platform cut. Usually 0.">
            <Input type="number" min={0} max={100} step="0.5" value={form.publisherCutPercent} onChange={(e) => set("publisherCutPercent", e.target.value)} />
          </Field>
          <Field label="Look">
            <div className="flex gap-2">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => set("primaryColor", e.target.value)}
                className="h-11 w-14 cursor-pointer rounded-xl border border-white/[0.1] bg-[#0C0C12] p-1"
                aria-label="Accent colour"
              />
              <Input value={form.primaryColor} onChange={(e) => set("primaryColor", e.target.value)} className="font-mono" aria-label="Accent colour hex" />
              <select value={form.theme} onChange={(e) => set("theme", e.target.value)} className="h-11 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 text-[14px]" aria-label="Theme">
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </div>
          </Field>
        </div>

        <Field label="Reward postback URL" hint="We call this on the publisher's server when a conversion is approved (status=confirmed) and again if it is reversed (status=rejected), as long as the URL has {status}.">
          <Input value={form.postbackUrl} onChange={(e) => set("postbackUrl", e.target.value)} placeholder="https://their-app.com/reward?user={user_id}&amount={user_reward}&status={status}" className="font-mono text-[13px]" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {REWARD_MACROS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set("postbackUrl", form.postbackUrl + m)}
                className="rounded-lg bg-[#8B6CFF]/[0.12] px-2 py-0.5 font-mono text-[11.5px] text-[#CFCDE0] hover:bg-[#ECE6FD]"
              >
                {m}
              </button>
            ))}
          </div>
        </Field>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving} className="gap-1.5">
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </div>
    </Panel>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-[12.5px] font-medium text-[#A3A1B5]">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-[12px] text-[#A3A1B5]">{hint}</span>}
    </label>
  )
}
