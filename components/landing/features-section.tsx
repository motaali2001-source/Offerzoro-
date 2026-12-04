import { 
  Target, 
  Users, 
  BarChart3, 
  Shield, 
  Zap, 
  Globe,
  ArrowUpRight
} from "lucide-react"

const features = [
  {
    icon: Target,
    title: "Real-Time Tracking",
    description: "Track clicks, conversions, and revenue in real-time with pixel-perfect accuracy. Never miss a conversion again.",
  },
  {
    icon: Users,
    title: "Affiliate Management",
    description: "Onboard, manage, and communicate with affiliates at scale. Set custom commission rates and approval workflows.",
  },
  {
    icon: BarChart3,
    title: "Advanced Analytics",
    description: "Deep insights into your campaign performance with customizable reports, attribution modeling, and trend analysis.",
  },
  {
    icon: Shield,
    title: "Fraud Prevention",
    description: "AI-powered fraud detection blocks suspicious traffic and protects your budget from invalid conversions.",
  },
  {
    icon: Zap,
    title: "Instant Payouts",
    description: "Automated payout processing with multiple payment methods. Pay affiliates on time, every time.",
  },
  {
    icon: Globe,
    title: "Multi-Currency Support",
    description: "Accept and pay in 135+ currencies with automatic conversion rates. Go global without the complexity.",
  },
]

export function FeaturesSection() {
  return (
    <section id="features" className="border-t border-border bg-canvas py-16 md:py-24">
      <div className="container mx-auto px-4 md:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center md:mb-16">
          <h2 className="mb-4 text-3xl font-bold tracking-tight md:text-4xl">
            Everything You Need to Scale
          </h2>
          <p className="text-muted-foreground md:text-lg">
            Powerful features built for modern affiliate marketers. Track, optimize, and grow your network.
          </p>
        </div>

        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group relative rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-brand-300 hover:shadow-xl hover:shadow-ink/5"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-ink group-hover:text-brand-300">
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-2 font-semibold">{feature.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
              <ArrowUpRight className="absolute right-4 top-4 h-4 w-4 text-muted-foreground/40 transition-all group-hover:text-primary" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
