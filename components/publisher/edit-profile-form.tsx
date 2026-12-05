"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { updatePublisherProfile } from "@/app/actions/publisher"
import { toast } from "sonner"
import { Loader2, Save } from "lucide-react"

interface ProfileData {
  name: string
  company?: string | null
  website?: string | null
  phone?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  country?: string | null
  taxId?: string | null
}

export function EditProfileForm({ profile }: { profile: ProfileData }) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    name: profile.name || "",
    company: profile.company || "",
    website: profile.website || "",
    phone: profile.phone || "",
    addressLine1: profile.addressLine1 || "",
    addressLine2: profile.addressLine2 || "",
    city: profile.city || "",
    state: profile.state || "",
    postalCode: profile.postalCode || "",
    country: profile.country || "",
    taxId: profile.taxId || "",
  })

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) {
      toast.error("Name is required")
      return
    }
    setLoading(true)
    try {
      await updatePublisherProfile(form)
      toast.success("Profile updated successfully")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update profile")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-950"><p className="font-semibold">Keep your publisher identity current</p><p className="mt-1 text-brand-900/70">Accurate contact, billing, and tax details help prevent payout delays.</p></div>
      {/* Personal & Business */}
      <div>
        <h3 className="mb-1 text-sm font-semibold text-[#1C1442]">Personal & Business</h3>
        <p className="mb-4 text-xs text-muted-foreground">Your name and company information.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Full Name *</Label>
            <Input id="name" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="John Doe" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company">Company</Label>
            <Input id="company" value={form.company} onChange={(e) => update("company", e.target.value)} placeholder="Acme Media LLC" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="website">Website</Label>
            <Input id="website" value={form.website} onChange={(e) => update("website", e.target.value)} placeholder="https://example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+1 555 123 4567" />
          </div>
        </div>
      </div>

      {/* Address */}
      <div>
        <h3 className="mb-1 text-sm font-semibold text-[#1C1442]">Address</h3>
        <p className="mb-4 text-xs text-muted-foreground">Used for billing and compliance.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="addressLine1">Address Line 1</Label>
            <Input id="addressLine1" value={form.addressLine1} onChange={(e) => update("addressLine1", e.target.value)} placeholder="123 Main Street" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="addressLine2">Address Line 2</Label>
            <Input id="addressLine2" value={form.addressLine2} onChange={(e) => update("addressLine2", e.target.value)} placeholder="Apartment, suite, unit, etc. (optional)" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input id="city" value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="San Francisco" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="state">State / Province</Label>
            <Input id="state" value={form.state} onChange={(e) => update("state", e.target.value)} placeholder="California" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="postalCode">Postal Code</Label>
            <Input id="postalCode" value={form.postalCode} onChange={(e) => update("postalCode", e.target.value)} placeholder="94105" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="country">Country</Label>
            <Input id="country" value={form.country} onChange={(e) => update("country", e.target.value)} placeholder="United States" />
          </div>
        </div>
      </div>

      {/* Tax */}
      <div>
        <h3 className="mb-1 text-sm font-semibold text-[#1C1442]">Tax Information</h3>
        <p className="mb-4 text-xs text-muted-foreground">Optional — required in some regions for payouts.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="taxId">Tax ID / VAT Number</Label>
            <Input id="taxId" value={form.taxId} onChange={(e) => update("taxId", e.target.value)} placeholder="Tax identification number" />
          </div>
        </div>
      </div>

      <div className="flex justify-end border-t border-[#1C1442]/[0.07] pt-4">
        <Button type="submit" disabled={loading} className="gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </Button>
      </div>
    </form>
  )
}
