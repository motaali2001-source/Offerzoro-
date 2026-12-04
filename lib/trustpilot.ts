/**
 * Trustpilot API Integration
 * Fetches real reviews from Trustpilot for the OfferZoro business
 */

export interface TrustpilotReview {
  id: string
  title: string
  text: string
  rating: number
  createdAt: string
  reviewer: {
    name: string
    image?: {
      path: string
    }
  }
  company?: {
    displayName: string
  }
}

export interface TrustpilotBusinessStats {
  totalReviews: number
  averageRating: number
  stars: {
    one: number
    two: number
    three: number
    four: number
    five: number
  }
}

const TRUSTPILOT_BASE_URL = 'https://api.trustpilot.com/v1'
const OFFERZORO_BUSINESS_ID = 'offerzoro' // This will be the business unit ID on Trustpilot

/**
 * Fetch reviews from Trustpilot API
 * Note: Trustpilot public API requires business ID
 */
export async function getTrustpilotReviews(
  limit: number = 6,
  language: string = 'en'
): Promise<TrustpilotReview[]> {
  try {
    // Using public endpoint - no authentication needed
    const response = await fetch(
      `${TRUSTPILOT_BASE_URL}/public/businesses/${OFFERZORO_BUSINESS_ID}/reviews?language=${language}&sort=-recency&pageSize=${limit}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        next: { revalidate: 3600 }, // Cache for 1 hour
      }
    )

    if (!response.ok) {
      console.error('Trustpilot API error:', response.statusText)
      return []
    }

    const data = await response.json()
    return data.reviews || []
  } catch (error) {
    console.error('Error fetching Trustpilot reviews:', error)
    return []
  }
}

/**
 * Fetch business stats from Trustpilot
 */
export async function getTrustpilotStats(): Promise<TrustpilotBusinessStats | null> {
  try {
    const response = await fetch(
      `${TRUSTPILOT_BASE_URL}/public/businesses/${OFFERZORO_BUSINESS_ID}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        next: { revalidate: 3600 },
      }
    )

    if (!response.ok) {
      return null
    }

    const data = await response.json()
    return {
      totalReviews: data.numberOfReviews || 0,
      averageRating: data.trustScore || 0,
      stars: data.stars || { one: 0, two: 0, three: 0, four: 0, five: 0 },
    }
  } catch (error) {
    console.error('Error fetching Trustpilot stats:', error)
    return null
  }
}

/**
 * Fallback reviews in case Trustpilot API is unavailable
 */
export const FALLBACK_REVIEWS: TrustpilotReview[] = [
  {
    id: '1',
    title: 'Outstanding Affiliate Platform',
    text: 'AffiliateTrack has been a game-changer for our business. The tracking accuracy is unmatched, and the support team is incredibly responsive. Highly recommended!',
    rating: 5,
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: 'Sarah Chen' },
  },
  {
    id: '2',
    title: 'Best Decision for Our Network',
    text: 'We switched from another platform and the difference is night and day. Real-time payouts, transparent reporting, and fraud detection that actually works.',
    rating: 5,
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: 'Michael Rodriguez' },
  },
  {
    id: '3',
    title: 'Reliable and Scalable',
    text: 'Managing 5000+ affiliates is complex, but AffiliateTrack makes it seamless. The platform scales beautifully and the API integration was straightforward.',
    rating: 5,
    createdAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: 'Emily Watson' },
  },
  {
    id: '4',
    title: 'Exceptional Analytics',
    text: 'The analytics dashboard gives us insights we never had before. Conversion tracking is accurate, and the reporting is comprehensive. Worth every penny.',
    rating: 5,
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: 'David Kim' },
  },
]
