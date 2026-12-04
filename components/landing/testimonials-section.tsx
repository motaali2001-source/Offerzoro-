import { Star } from "lucide-react"

const testimonials = [
  {
    name: "Sarah Chen",
    role: "Affiliate Manager",
    company: "TechStartup Inc",
    avatar: "SC",
    content:
      "AffiliateTrack transformed how we manage our affiliate program. The real-time analytics and automated payouts saved us hours every week.",
    rating: 5,
  },
  {
    name: "Michael Rodriguez",
    role: "Performance Marketing Lead",
    company: "E-Commerce Giant",
    avatar: "MR",
    content:
      "The best affiliate tracking solution we have ever used. The fraud detection alone has saved us thousands in invalid commissions.",
    rating: 5,
  },
  {
    name: "Emily Watson",
    role: "Digital Marketing Director",
    company: "SaaS Platform",
    avatar: "EW",
    content:
      "We switched from a legacy solution and never looked back. The UI is intuitive, and the support team is incredibly responsive.",
    rating: 5,
  },
  {
    name: "David Kim",
    role: "Founder",
    company: "Affiliate Network Pro",
    avatar: "DK",
    content:
      "Running a network with 5000+ affiliates requires robust tools. AffiliateTrack handles the scale effortlessly.",
    rating: 5,
  },
  {
    name: "Jessica Taylor",
    role: "Growth Manager",
    company: "FinTech Startup",
    avatar: "JT",
    content:
      "The conversion tracking is incredibly accurate. We finally have confidence in our attribution data.",
    rating: 5,
  },
  {
    name: "Alex Johnson",
    role: "VP of Partnerships",
    company: "Media Company",
    avatar: "AJ",
    content:
      "The API integration was seamless. Our dev team had everything running within a day.",
    rating: 5,
  },
]

export function TestimonialsSection() {
  return (
    <section
      id="testimonials"
      className="border-t border-border/40 bg-muted/30 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            Testimonials
          </p>
          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Trusted by Industry Leaders
          </h2>
          <p className="mt-4 text-pretty text-lg text-muted-foreground">
            See what our customers have to say about their experience with AffiliateTrack.
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((testimonial) => (
            <div
              key={testimonial.name}
              className="flex flex-col rounded-xl border border-border/50 bg-card p-6"
            >
              {/* Stars */}
              <div className="mb-4 flex gap-1">
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-4 w-4 fill-amber-400 text-amber-400"
                  />
                ))}
              </div>

              {/* Content */}
              <p className="mb-6 flex-1 text-sm leading-relaxed text-muted-foreground">
                &ldquo;{testimonial.content}&rdquo;
              </p>

              {/* Author */}
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {testimonial.avatar}
                </div>
                <div>
                  <div className="text-sm font-semibold">{testimonial.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {testimonial.role}, {testimonial.company}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
