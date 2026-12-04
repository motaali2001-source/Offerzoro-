"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { registerAsPublisher } from "@/app/actions/publisher"

export function RegisterPublisher({ userEmail, userName }: { userEmail: string; userName?: string | null }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({ name: userName || "", company: "", website: "" })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await registerAsPublisher({
        name: formData.name,
        company: formData.company || undefined,
        website: formData.website || undefined,
      })
      toast.success("Application sent", { description: "Welcome to OfferZoro!" })
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn't send your application. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="portal-enter w-full max-w-md overflow-hidden rounded-[28px] bg-white ring-1 ring-[#0B0A1F]/[0.06] shadow-[0_30px_80px_-40px_rgba(11,10,31,0.35)]">
      <div className="portal-glow bg-[#0B0A1F] px-6 pb-6 pt-7 text-white sm:px-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1 text-[12px] font-semibold text-white/70 ring-1 ring-inset ring-white/10">
          <Sparkles className="h-3.5 w-3.5 text-[#B9AEFF]" /> One last step
        </span>
        <h1 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.035em]">Become a publisher</h1>
        <p className="mt-1.5 text-[14.5px] text-white/60">Tell us a little about you and we&apos;ll review your account.</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 px-6 py-6 sm:px-8">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Jane Doe" required autoComplete="name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={userEmail} disabled />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="company">
            Company <span className="font-normal text-[#0B0A1F]/40">(optional)</span>
          </Label>
          <Input id="company" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} placeholder="Your company" autoComplete="organization" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="website">
            Website or app <span className="font-normal text-[#0B0A1F]/40">(optional)</span>
          </Label>
          <Input id="website" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} placeholder="https://yoursite.com" type="url" autoComplete="url" />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          {loading ? "Sending…" : "Send application"}
        </Button>
      </form>
    </div>
  )
}
