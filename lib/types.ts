export interface Offer {
  id: string
  name: string
  description: string
  trackingUrl: string
  payoutModel: 'CPA' | 'CPS' | 'CPL' | 'RevShare'
  payoutAmount: number
  status: 'active' | 'paused' | 'expired'
  countries: string[]
  category: string
  createdAt: Date
  metrics: {
    clicks: number
    conversions: number
    revenue: number
    conversionRate: number
  }
}

export interface Affiliate {
  id: string
  name: string
  email: string
  company: string
  avatar?: string
  trackingId: string
  status: 'active' | 'pending' | 'blocked'
  joinedAt: Date
  balance: number
  assignedOffers: string[]
  metrics: {
    clicks: number
    conversions: number
    revenue: number
    epc: number
  }
}

export interface TrackingEvent {
  id: string
  type: 'click' | 'conversion'
  affiliateId: string
  affiliateName: string
  offerId: string
  offerName: string
  timestamp: Date
  ip: string
  country: string
  countryCode: string
  device: string
  browser: string
  payout: number
  status: 'pending' | 'approved' | 'rejected'
  subId?: string
  referrer?: string
}

export interface Payout {
  id: string
  affiliateId: string
  affiliateName: string
  amount: number
  status: 'pending' | 'processing' | 'paid' | 'rejected'
  method: 'PayPal' | 'Wire Transfer' | 'Crypto' | 'Payoneer'
  requestedAt: Date
  processedAt?: Date
  notes?: string
}

export interface DashboardMetrics {
  totalRevenue: number
  revenueChange: number
  totalConversions: number
  conversionsChange: number
  totalClicks: number
  clicksChange: number
  activeAffiliates: number
  affiliatesChange: number
  avgEpc: number
  epcChange: number
  conversionRate: number
  conversionRateChange: number
}

export interface RevenueDataPoint {
  date: string
  revenue: number
  conversions: number
}

export interface CountryData {
  country: string
  countryCode: string
  conversions: number
  revenue: number
}

export interface TopPerformer {
  id: string
  name: string
  avatar?: string
  revenue: number
  conversions: number
  change: number
}

export interface RecentActivity {
  id: string
  type: 'conversion' | 'signup' | 'payout' | 'offer'
  message: string
  timestamp: Date
  amount?: number
}
