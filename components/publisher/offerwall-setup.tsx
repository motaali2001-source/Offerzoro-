"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { createOfferwall } from "@/app/actions/offerwall"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Sparkles, Coins, Palette, Zap, Percent } from "lucide-react"

export function OfferwallSetup() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "My Offerwall",
    pointsPerDollar: 100,
    currencyName: "Points",
    publisherCutPercent: 0,
    primaryColor: "#10b981",
    theme: "dark",
  })

  async function handleCreate() {
    setLoading(true)
    try {
      const created = await createOfferwall(formData)
      toast.success("Offerwall created successfully!")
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

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* Setup Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald-500" />
            Create Your Offerwall
          </CardTitle>
          <CardDescription>
            Set up an offerwall that you can embed in your website or app. Users complete offers and earn points.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">Offerwall Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="My Offerwall"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="currencyName" className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-500" />
              Reward Unit Name
            </Label>
            <Input
              id="currencyName"
              value={formData.currencyName}
              onChange={(e) => setFormData({ ...formData, currencyName: e.target.value })}
              placeholder="Points"
              maxLength={20}
            />
            <p className="text-xs text-muted-foreground">
              What your users see for the reward currency (e.g. Points, Coins, Gems, Credits)
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pointsPerDollar" className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-yellow-500" />
              {formData.currencyName || "Points"} per Dollar
            </Label>
            <Input
              id="pointsPerDollar"
              type="number"
              value={formData.pointsPerDollar}
              onChange={(e) => setFormData({ ...formData, pointsPerDollar: parseInt(e.target.value) || 100 })}
              min={1}
              max={1000000}
            />
            <p className="text-xs text-muted-foreground">
              Conversion rate: $1.00 = {formData.pointsPerDollar.toLocaleString("en-US")} {formData.currencyName || "Points"}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="publisherCutPercent" className="flex items-center gap-2">
              <Percent className="h-4 w-4 text-orange-500" />
              Your Cut (%)
            </Label>
            <Input
              id="publisherCutPercent"
              type="number"
              value={formData.publisherCutPercent}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  publisherCutPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                })
              }
              min={0}
              max={100}
              step={1}
            />
            <p className="text-xs text-muted-foreground">
              Percentage you keep from each offer. The rest is converted to points for your users.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="primaryColor" className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-pink-500" />
              Primary Color
            </Label>
            <div className="flex gap-2">
              <Input
                id="primaryColor"
                type="color"
                value={formData.primaryColor}
                onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                className="h-10 w-20 cursor-pointer p-1"
              />
              <Input
                value={formData.primaryColor}
                onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                placeholder="#10b981"
                className="flex-1"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Theme</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={formData.theme === "dark" ? "default" : "outline"}
                onClick={() => setFormData({ ...formData, theme: "dark" })}
                className="flex-1"
              >
                Dark
              </Button>
              <Button
                type="button"
                variant={formData.theme === "light" ? "default" : "outline"}
                onClick={() => setFormData({ ...formData, theme: "light" })}
                className="flex-1"
              >
                Light
              </Button>
            </div>
          </div>

          <Button onClick={handleCreate} disabled={loading} className="w-full" size="lg">
            {loading ? "Creating..." : "Create Offerwall"}
          </Button>
        </CardContent>
      </Card>

      {/* Preview */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Live Preview</CardTitle>
          <CardDescription>This is how your offerwall will look</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div
            className="min-h-[400px] p-4"
            style={{
              backgroundColor: formData.theme === "dark" ? "#0a0a0a" : "#ffffff",
              color: formData.theme === "dark" ? "#ffffff" : "#0a0a0a",
            }}
          >
            <div className="mb-4 text-center">
              <h3 className="text-[17px] font-semibold tracking-[-0.015em]" style={{ color: formData.primaryColor }}>
                {formData.name}
              </h3>
              <p className="text-sm opacity-60">Complete offers to earn {(formData.currencyName || "Points").toLowerCase()}</p>
            </div>

            {/* Sample Offers */}
            {[
              { name: "Sign up for App", points: formData.pointsPerDollar * 2 },
              { name: "Complete Survey", points: Math.round(formData.pointsPerDollar * 0.5) },
              { name: "Download & Play", points: formData.pointsPerDollar * 5 },
            ].map((offer, i) => (
              <div
                key={i}
                className="mb-3 flex items-center justify-between rounded-lg border p-3"
                style={{
                  borderColor: formData.theme === "dark" ? "#333" : "#e5e5e5",
                  backgroundColor: formData.theme === "dark" ? "#1a1a1a" : "#f5f5f5",
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${formData.primaryColor}20` }}
                  >
                    <Zap className="h-5 w-5" style={{ color: formData.primaryColor }} />
                  </div>
                  <span className="font-medium">{offer.name}</span>
                </div>
                <div
                  className="rounded-full px-3 py-1 text-sm font-semibold"
                  style={{
                    backgroundColor: formData.primaryColor,
                    color: "#fff",
                  }}
                >
                  +{offer.points.toLocaleString("en-US")} {(formData.currencyName || "Points").toLowerCase()}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
