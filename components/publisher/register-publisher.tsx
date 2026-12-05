"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { BarChart3, LayoutGrid, Loader2, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { registerAsPublisher } from "@/app/actions/publisher"

const PERKS = [
  { icon: LayoutGrid, title: "A branded offerwall", text: "Your colours and your currency, ready to embed in minutes." },
  { icon: BarChart3, title: "Live reports", text: "Every click and conversion, by offer and country." },
  { icon: Wallet, title: "A wallet that pays out", text: "Request a payout as soon as you reach the minimum." },
]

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
      toast.success("You're in", { description: "Welcome to OfferZoro!" })
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn't send your application. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="portal-enter grid w-full max-w-[980px] grid-cols-1 items-center gap-8 lg:grid-cols-[1fr_440px] lg:gap-14">
      <div>
        <p className="text-[13px] text-white/45">Publisher account</p>
        <h1 className="mt-2 text-balance font-display text-[32px] font-semibold leading-[1.05] tracking-[-0.04em] text-white sm:text-[44px]">
          Turn your traffic into <span className="mn-text-grad">earnings</span>
        </h1>
        <p className="mt-4 max-w-[460px] text-pretty text-[15.5px] leading-relaxed text-white/60">
          Tell us who you are and your publisher panel opens right away: offers, reports, offerwalls and your wallet.
        </p>
        <ul className="mt-8 hidden space-y-5 lg:block">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#C2B6FF]">
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-[15px] font-medium text-white">{title}</span>
                <span className="block text-[13.5px] text-white/50">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mn-edge relative space-y-4 overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-6 sm:p-7"
      >
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold text-white">Your details</p>
          <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/50">Takes a minute</span>
        </div>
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
            Company <span className="font-normal text-white/35">(optional)</span>
          </Label>
          <Input id="company" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} placeholder="Your company" autoComplete="organization" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="website">
            Website or app <span className="font-normal text-white/35">(optional)</span>
          </Label>
          <Input id="website" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} placeholder="https://yoursite.com" type="url" autoComplete="url" />
        </div>
        <Button type="submit" variant="bright" className="h-12 w-full rounded-full text-[15px] font-semibold" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          {loading ? "Setting up…" : "Open my panel"}
        </Button>
        <p className="text-center text-[12px] text-white/40">You can change these details later in your profile.</p>
      </form>
    </div>
  )
}
