"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, Play, TrendingUp, Users, DollarSign, BarChart3 } from "lucide-react"

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-ink" />
      <div className="pointer-events-none absolute inset-x-0 top-[520px] -z-10 h-40 bg-gradient-to-b from-ink to-background" />

      <div className="container mx-auto px-4 py-16 md:px-6 md:py-24 lg:py-32">
        <div className="mx-auto max-w-4xl text-center">
          <Badge variant="secondary" className="mb-6 border-brand-400/30 bg-brand-400/10 text-brand-200">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent" />
            Trusted by 500+ affiliate networks worldwide
          </Badge>

          <h1 className="mb-6 text-balance text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
            Scale your affiliate program with{" "}
            <span className="text-brand-300">precision tracking</span>
          </h1>

          <p className="mx-auto mb-8 max-w-2xl text-pretty text-lg text-slate-300 md:text-xl">
            The all-in-one affiliate marketing platform that helps you manage partners, 
            track conversions, and optimize payouts in real-time. Grow revenue effortlessly.
          </p>

          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" className="h-12 px-8 text-base" asChild>
              <Link href="/dashboard">
                Start Free Trial
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 px-8 text-base">
              <Play className="mr-2 h-4 w-4" />
              Watch Demo
            </Button>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            No credit card required. 14-day free trial.
          </p>
        </div>

        {/* Stats row */}
        <div className="mx-auto mt-16 grid max-w-4xl grid-cols-2 gap-3 sm:gap-6 md:grid-cols-4">
          <StatCard icon={TrendingUp} value="$2.5B+" label="Revenue Tracked" />
          <StatCard icon={Users} value="50K+" label="Active Affiliates" />
          <StatCard icon={BarChart3} value="99.9%" label="Uptime SLA" />
          <StatCard icon={DollarSign} value="150M+" label="Conversions" />
        </div>

        {/* Dashboard preview */}
        <div className="relative mx-auto mt-16 max-w-5xl">
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-primary/5">
            <div className="flex items-center gap-2 border-b border-border bg-muted/30 px-4 py-3">
              <div className="h-3 w-3 rounded-full bg-destructive/60" />
              <div className="h-3 w-3 rounded-full bg-chart-3/60" />
              <div className="h-3 w-3 rounded-full bg-accent/60" />
              <span className="ml-2 text-xs text-muted-foreground">dashboard.affiliatetrack.io</span>
            </div>
            <div className="relative aspect-[16/9] bg-muted/20 p-4 md:p-6">
              <DashboardMockup />
            </div>
          </div>
          {/* Decorative glow */}
          <div className="absolute -bottom-4 left-1/2 h-32 w-3/4 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
        </div>
      </div>
    </section>
  )
}

function StatCard({ icon: Icon, value, label }: { icon: React.ElementType; value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-border/50 bg-card/50 p-4 backdrop-blur-sm">
      <Icon className="h-5 w-5 text-primary" />
      <span className="text-2xl font-bold md:text-3xl">{value}</span>
      <span className="text-xs text-muted-foreground md:text-sm">{label}</span>
    </div>
  )
}

function DashboardMockup() {
  return (
    <div className="grid h-full gap-4 md:grid-cols-3">
      {/* Left column - Stats */}
      <div className="flex flex-col gap-4 md:col-span-2">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Today Revenue", value: "$12,450", change: "+12.5%" },
            { label: "Conversions", value: "1,234", change: "+8.2%" },
            { label: "Active Offers", value: "48", change: "+3" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-border/50 bg-background p-3">
              <p className="text-[10px] text-muted-foreground md:text-xs">{stat.label}</p>
              <p className="text-sm font-bold md:text-lg">{stat.value}</p>
              <p className="text-[10px] text-accent md:text-xs">{stat.change}</p>
            </div>
          ))}
        </div>
        {/* Chart mockup */}
        <div className="flex-1 rounded-lg border border-border/50 bg-background p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium">Revenue Overview</span>
            <span className="text-[10px] text-muted-foreground">Last 7 days</span>
          </div>
          <div className="flex h-24 items-end gap-1 md:h-32">
            {[40, 65, 45, 80, 55, 90, 75].map((height, i) => (
              <div key={i} className="flex-1 rounded-t bg-primary/80" style={{ height: `${height}%` }} />
            ))}
          </div>
        </div>
      </div>
      {/* Right column - Recent activity */}
      <div className="rounded-lg border border-border/50 bg-background p-3">
        <span className="text-xs font-medium">Recent Conversions</span>
        <div className="mt-3 flex flex-col gap-2">
          {[
            { name: "John D.", amount: "$125.00", time: "2m ago" },
            { name: "Sarah K.", amount: "$89.50", time: "5m ago" },
            { name: "Mike R.", amount: "$245.00", time: "12m ago" },
            { name: "Lisa M.", amount: "$67.00", time: "18m ago" },
          ].map((item) => (
            <div key={item.name} className="flex items-center justify-between rounded bg-muted/30 px-2 py-1.5">
              <div>
                <p className="text-[10px] font-medium md:text-xs">{item.name}</p>
                <p className="text-[8px] text-muted-foreground md:text-[10px]">{item.time}</p>
              </div>
              <span className="text-[10px] font-semibold text-accent md:text-xs">{item.amount}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
