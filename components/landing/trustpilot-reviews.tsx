import { Star, TrendingUp } from "lucide-react"
import { getTrustpilotReviews, getTrustpilotStats, FALLBACK_REVIEWS } from "@/lib/trustpilot"

export async function TrustpilotReviewsSection() {
  const [reviews, stats] = await Promise.all([
    getTrustpilotReviews(6),
    getTrustpilotStats(),
  ])

  // Use fallback if no reviews fetched
  const displayReviews = reviews.length > 0 ? reviews : FALLBACK_REVIEWS
  const displayStats = stats || {
    totalReviews: 1200,
    averageRating: 4.8,
    stars: { one: 5, two: 10, three: 25, four: 150, five: 1010 },
  }

  return (
    <section className="border-t border-border/40 bg-muted/30 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header with Trustpilot Badge */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/50 bg-amber-50/50 px-4 py-2 mb-4">
            <TrendingUp className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-700">Trusted by Thousands</span>
          </div>

          <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Real Reviews from Trustpilot
          </h2>

          {/* Trustpilot Stats */}
          <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-5 w-5 ${
                      i < Math.floor(displayStats.averageRating)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-300'
                    }`}
                  />
                ))}
              </div>
              <span className="font-bold text-lg">
                {displayStats.averageRating.toFixed(1)}/5.0
              </span>
            </div>
            <span className="text-sm text-muted-foreground">
              Based on {displayStats.totalReviews.toLocaleString()} reviews on Trustpilot
            </span>
          </div>

          <p className="mt-4 text-pretty text-lg text-muted-foreground">
            See what our customers say about their experience with OfferZoro
          </p>
        </div>

        {/* Reviews Grid */}
        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {displayReviews.slice(0, 6).map((review) => (
            <div
              key={review.id}
              className="flex flex-col rounded-xl border border-border/50 bg-card p-6 transition-all hover:shadow-md hover:border-amber-200/50"
            >
              {/* Stars */}
              <div className="mb-3 flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${
                      i < review.rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-300'
                    }`}
                  />
                ))}
              </div>

              {/* Title */}
              {review.title && (
                <h3 className="mb-2 font-semibold text-sm leading-snug line-clamp-2">
                  {review.title}
                </h3>
              )}

              {/* Content */}
              <p className="mb-6 flex-1 text-sm leading-relaxed text-muted-foreground line-clamp-4">
                &ldquo;{review.text}&rdquo;
              </p>

              {/* Author and Date */}
              <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-4">
                <div>
                  <div className="text-sm font-semibold">{review.reviewer.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(review.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                    })}
                  </div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {review.reviewer.name.charAt(0)}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Trustpilot Link */}
        <div className="mt-12 flex justify-center">
          <a
            href="https://www.trustpilot.com/review/offerzoro.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-border/50 bg-card px-6 py-3 text-sm font-semibold transition-all hover:bg-primary/5 hover:border-primary/20"
          >
            <span>View all reviews on Trustpilot</span>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19.5 13.5l-7 7H5V7h9.5m0-2h-9A2 2 0 003 7v12a2 2 0 002 2h7.5l9-9V11.5a2 2 0 00-2-2z" />
            </svg>
          </a>
        </div>
      </div>
    </section>
  )
}
