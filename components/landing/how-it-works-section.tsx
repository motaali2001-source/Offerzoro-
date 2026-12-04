import { CheckCircle2 } from "lucide-react"

const steps = [
  {
    number: "01",
    title: "Create Your Offers",
    description: "Set up your affiliate offers with custom commission rates, tracking parameters, and conversion goals.",
    features: ["Custom payout models", "Landing page URLs", "Conversion tracking pixels"],
  },
  {
    number: "02",
    title: "Invite Affiliates",
    description: "Onboard partners with unique tracking links. Set approval rules and performance tiers automatically.",
    features: ["Unique tracking links", "Auto-approval rules", "Performance tiers"],
  },
  {
    number: "03",
    title: "Track & Optimize",
    description: "Monitor real-time performance with detailed analytics. Identify top performers and optimize campaigns.",
    features: ["Real-time dashboards", "Attribution reports", "A/B testing"],
  },
  {
    number: "04",
    title: "Pay & Scale",
    description: "Automate payouts to your affiliates. Scale what works and grow your revenue exponentially.",
    features: ["Auto payouts", "Multi-currency", "Growth insights"],
  },
]

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 md:py-24">
      <div className="container mx-auto px-4 md:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center md:mb-16">
          <h2 className="mb-4 text-3xl font-bold tracking-tight md:text-4xl">
            How It Works
          </h2>
          <p className="text-muted-foreground md:text-lg">
            Get started in minutes. Our intuitive platform guides you every step of the way.
          </p>
        </div>

        <div className="mx-auto max-w-4xl">
          <div className="relative">
            {/* Vertical line */}
            <div className="absolute left-8 top-8 hidden h-[calc(100%-4rem)] w-px bg-border md:left-1/2 md:block md:-translate-x-1/2" />

            <div className="flex flex-col gap-8 md:gap-12">
              {steps.map((step, index) => (
                <div
                  key={step.number}
                  className={`relative flex flex-col gap-6 md:flex-row md:gap-12 ${
                    index % 2 === 1 ? "md:flex-row-reverse" : ""
                  }`}
                >
                  {/* Number badge */}
                  <div className="absolute left-0 top-0 flex h-16 w-16 items-center justify-center rounded-full border-4 border-background bg-primary text-xl font-bold text-primary-foreground md:left-1/2 md:-translate-x-1/2">
                    {step.number}
                  </div>

                  {/* Content */}
                  <div className={`flex-1 pl-24 md:pl-0 ${index % 2 === 1 ? "md:text-right" : ""}`}>
                    <div className={`rounded-xl border border-border bg-card p-6 ${index % 2 === 1 ? "md:ml-auto" : ""} md:max-w-sm`}>
                      <h3 className="mb-2 text-xl font-semibold">{step.title}</h3>
                      <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                      <ul className={`flex flex-col gap-2 ${index % 2 === 1 ? "md:items-end" : ""}`}>
                        {step.features.map((feature) => (
                          <li key={feature} className="flex items-center gap-2 text-sm">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Spacer for alternating layout */}
                  <div className="hidden flex-1 md:block" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
