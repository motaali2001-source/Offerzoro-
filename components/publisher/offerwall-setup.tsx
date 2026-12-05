"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import { createOfferwall } from "@/app/actions/offerwall"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label as CardLabel, Surface } from "@/components/publisher/studio"
import { ColorField, ThemeField, WallPreview } from "@/components/publisher/wall-preview"

function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-[13.5px] font-medium text-white/85">
        {label}
      </label>
      {children}
      {hint && <p className="text-[12.5px] leading-relaxed text-white/45">{hint}</p>}
    </div>
  )
}

/** Create a new offerwall: settings on the left, a live preview on the right. */
/** Share of the publisher's earnings a new wall gives its users (the database default). */
const DEFAULT_USER_SHARE = 80

export function OfferwallSetup() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "My Offerwall",
    pointsPerDollar: 100,
    currencyName: "Points",
    publisherCutPercent: 0,
    primaryColor: "#6F52FF",
    theme: "dark",
  })

  async function handleCreate() {
    setLoading(true)
    try {
      const created = await createOfferwall(formData)
      toast.success("Offerwall created")
      if (created?.id) {
        router.push(`/publisher/offerwall/${created.id}`)
      } else {
        router.refresh()
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create offerwall")
    } finally {
      setLoading(false)
    }
  }

  const unit = formData.currencyName || "Points"

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <Surface className="space-y-5 p-5 sm:p-6">
          <CardLabel>1 · Name and currency</CardLabel>
          <Field label="Offerwall name" htmlFor="ow-name">
            <Input id="ow-name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="My Offerwall" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Currency name" htmlFor="ow-currency" hint="What your users collect: Points, Coins, Gems…">
              <Input
                id="ow-currency"
                value={formData.currencyName}
                onChange={(e) => setFormData({ ...formData, currencyName: e.target.value })}
                placeholder="Points"
                maxLength={20}
              />
            </Field>
            <Field label={`${unit} per $1`} htmlFor="ow-rate" hint={`$1.00 = ${formData.pointsPerDollar.toLocaleString("en-US")} ${unit}`}>
              <Input
                id="ow-rate"
                type="number"
                value={formData.pointsPerDollar}
                onChange={(e) => setFormData({ ...formData, pointsPerDollar: parseInt(e.target.value) || 100 })}
                min={1}
                max={1000000}
              />
            </Field>
          </div>
          <Field
            label="Wall fee (%)"
            htmlFor="ow-cut"
            hint={`Taken off what you earn on this wall; keep it at 0 for your full payout. Your users get ${DEFAULT_USER_SHARE}% of what you earn, and you can change that after creating.`}
          >
            <Input
              id="ow-cut"
              type="number"
              value={formData.publisherCutPercent}
              onChange={(e) => setFormData({ ...formData, publisherCutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
              min={0}
              max={100}
              step={1}
            />
          </Field>
        </Surface>

        <Surface className="space-y-5 p-5 sm:p-6">
          <CardLabel>2 · Look</CardLabel>
          <Field label="Accent colour">
            <ColorField id="ow-color" value={formData.primaryColor} onChange={(v) => setFormData({ ...formData, primaryColor: v })} />
          </Field>
          <Field label="Theme">
            <ThemeField value={formData.theme} onChange={(v) => setFormData({ ...formData, theme: v })} />
          </Field>
        </Surface>

        <Button onClick={handleCreate} disabled={loading} variant="bright" className="h-12 w-full rounded-full text-[15px] font-semibold">
          {loading && <Loader2 className="animate-spin" />}
          {loading ? "Creating…" : "Create offerwall"}
        </Button>
      </div>

      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <Surface className="overflow-hidden p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <CardLabel>Live preview</CardLabel>
              <span className="text-[12px] text-white/35">Updates as you type</span>
            </div>
            <WallPreview
              className="mt-5"
              name={formData.name}
              currency={formData.currencyName}
              color={formData.primaryColor}
              theme={formData.theme}
              pointsPerDollar={formData.pointsPerDollar}
              userShare={((100 - formData.publisherCutPercent) * DEFAULT_USER_SHARE) / 100}
            />
          </Surface>
        </div>
      </div>
    </div>
  )
}
