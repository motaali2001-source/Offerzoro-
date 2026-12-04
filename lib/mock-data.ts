import type {
  Offer,
  Affiliate,
  TrackingEvent,
  Payout,
  DashboardMetrics,
  RevenueDataPoint,
  CountryData,
  TopPerformer,
  RecentActivity,
} from './types'

// Helper to create dates relative to now
const daysAgo = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

const hoursAgo = (hours: number) => {
  const date = new Date()
  date.setHours(date.getHours() - hours)
  return date
}

const minutesAgo = (minutes: number) => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - minutes)
  return date
}

// Dashboard Metrics
export const dashboardMetrics: DashboardMetrics = {
  totalRevenue: 127543.82,
  revenueChange: 12.5,
  totalConversions: 8432,
  conversionsChange: 8.2,
  totalClicks: 245892,
  clicksChange: -2.1,
  activeAffiliates: 156,
  affiliatesChange: 15.3,
  avgEpc: 0.52,
  epcChange: 5.7,
  conversionRate: 3.43,
  conversionRateChange: 1.2,
}

// Revenue Chart Data (last 30 days)
export const revenueData: RevenueDataPoint[] = Array.from({ length: 30 }, (_, i) => {
  const date = new Date()
  date.setDate(date.getDate() - (29 - i))
  const baseRevenue = 3500 + Math.random() * 2000
  const weekendDip = [0, 6].includes(date.getDay()) ? 0.7 : 1
  return {
    date: date.toISOString().split('T')[0],
    revenue: Math.round(baseRevenue * weekendDip),
    conversions: Math.round((baseRevenue * weekendDip) / 15),
  }
})

// Country Distribution
export const countryData: CountryData[] = [
  { country: 'United States', countryCode: 'US', conversions: 3245, revenue: 48675 },
  { country: 'United Kingdom', countryCode: 'GB', conversions: 1876, revenue: 28140 },
  { country: 'Germany', countryCode: 'DE', conversions: 1234, revenue: 18510 },
  { country: 'Canada', countryCode: 'CA', conversions: 987, revenue: 14805 },
  { country: 'Australia', countryCode: 'AU', conversions: 654, revenue: 9810 },
  { country: 'France', countryCode: 'FR', conversions: 436, revenue: 6540 },
]

// Offers
export const offers: Offer[] = [
  {
    id: 'off-001',
    name: 'Premium VPN Annual',
    description: 'Top-tier VPN service with annual subscription. High converting offer with excellent EPCs.',
    trackingUrl: 'https://track.example.com/offer/vpn-annual',
    payoutModel: 'CPA',
    payoutAmount: 45.00,
    status: 'active',
    countries: ['US', 'CA', 'GB', 'AU', 'DE'],
    category: 'Software',
    createdAt: daysAgo(120),
    metrics: { clicks: 45230, conversions: 1892, revenue: 85140, conversionRate: 4.18 },
  },
  {
    id: 'off-002',
    name: 'Crypto Trading Platform',
    description: 'Leading cryptocurrency exchange platform. Pays on qualified sign-up with deposit.',
    trackingUrl: 'https://track.example.com/offer/crypto-trade',
    payoutModel: 'CPA',
    payoutAmount: 120.00,
    status: 'active',
    countries: ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'NL'],
    category: 'Finance',
    createdAt: daysAgo(90),
    metrics: { clicks: 28450, conversions: 567, revenue: 68040, conversionRate: 1.99 },
  },
  {
    id: 'off-003',
    name: 'Online Course Bundle',
    description: 'Comprehensive online learning platform subscription with 1000+ courses.',
    trackingUrl: 'https://track.example.com/offer/courses',
    payoutModel: 'RevShare',
    payoutAmount: 30,
    status: 'active',
    countries: ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'ES', 'IT'],
    category: 'Education',
    createdAt: daysAgo(60),
    metrics: { clicks: 67890, conversions: 2345, revenue: 42210, conversionRate: 3.45 },
  },
  {
    id: 'off-004',
    name: 'Health Supplements',
    description: 'Premium health and wellness supplements with recurring commissions.',
    trackingUrl: 'https://track.example.com/offer/health-supps',
    payoutModel: 'CPS',
    payoutAmount: 25,
    status: 'active',
    countries: ['US', 'CA'],
    category: 'Health',
    createdAt: daysAgo(45),
    metrics: { clicks: 34560, conversions: 1456, revenue: 36400, conversionRate: 4.21 },
  },
  {
    id: 'off-005',
    name: 'Mobile Game Install',
    description: 'Popular mobile RPG game. Pay per install with high volume potential.',
    trackingUrl: 'https://track.example.com/offer/mobile-game',
    payoutModel: 'CPA',
    payoutAmount: 2.50,
    status: 'active',
    countries: ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'JP', 'KR'],
    category: 'Gaming',
    createdAt: daysAgo(30),
    metrics: { clicks: 156780, conversions: 8234, revenue: 20585, conversionRate: 5.25 },
  },
  {
    id: 'off-006',
    name: 'Dating App Premium',
    description: 'Leading dating application with premium membership conversion.',
    trackingUrl: 'https://track.example.com/offer/dating-app',
    payoutModel: 'CPA',
    payoutAmount: 35.00,
    status: 'paused',
    countries: ['US', 'CA', 'GB'],
    category: 'Dating',
    createdAt: daysAgo(180),
    metrics: { clicks: 23450, conversions: 687, revenue: 24045, conversionRate: 2.93 },
  },
  {
    id: 'off-007',
    name: 'Web Hosting Pro',
    description: 'Enterprise web hosting solution with high ticket commissions.',
    trackingUrl: 'https://track.example.com/offer/hosting',
    payoutModel: 'CPA',
    payoutAmount: 85.00,
    status: 'active',
    countries: ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'NL', 'SE'],
    category: 'Software',
    createdAt: daysAgo(200),
    metrics: { clicks: 12340, conversions: 234, revenue: 19890, conversionRate: 1.90 },
  },
  {
    id: 'off-008',
    name: 'Insurance Quotes',
    description: 'Auto and home insurance lead generation. Pays per qualified lead.',
    trackingUrl: 'https://track.example.com/offer/insurance',
    payoutModel: 'CPL',
    payoutAmount: 15.00,
    status: 'expired',
    countries: ['US'],
    category: 'Finance',
    createdAt: daysAgo(365),
    metrics: { clicks: 45670, conversions: 3456, revenue: 51840, conversionRate: 7.57 },
  },
]

// Affiliates
export const affiliates: Affiliate[] = [
  {
    id: 'aff-001',
    name: 'Alex Thompson',
    email: 'alex.t@affiliatemail.com',
    company: 'Digital Marketing Pro',
    trackingId: 'DMP2024',
    status: 'active',
    joinedAt: daysAgo(365),
    balance: 4523.45,
    assignedOffers: ['off-001', 'off-002', 'off-003', 'off-005'],
    metrics: { clicks: 45230, conversions: 1892, revenue: 28540, epc: 0.63 },
  },
  {
    id: 'aff-002',
    name: 'Sarah Chen',
    email: 'sarah.c@mediabuyers.io',
    company: 'MediaBuyers Inc',
    trackingId: 'MBI2024',
    status: 'active',
    joinedAt: daysAgo(280),
    balance: 8912.30,
    assignedOffers: ['off-001', 'off-002', 'off-004', 'off-007'],
    metrics: { clicks: 67890, conversions: 2456, revenue: 45230, epc: 0.67 },
  },
  {
    id: 'aff-003',
    name: 'Mike Rodriguez',
    email: 'mike.r@conversionkings.com',
    company: 'Conversion Kings',
    trackingId: 'CK2024',
    status: 'active',
    joinedAt: daysAgo(180),
    balance: 2341.80,
    assignedOffers: ['off-002', 'off-003', 'off-005', 'off-006'],
    metrics: { clicks: 34560, conversions: 987, revenue: 18760, epc: 0.54 },
  },
  {
    id: 'aff-004',
    name: 'Emily Watson',
    email: 'emily.w@trafficmasters.net',
    company: 'Traffic Masters',
    trackingId: 'TM2024',
    status: 'active',
    joinedAt: daysAgo(150),
    balance: 6789.20,
    assignedOffers: ['off-001', 'off-003', 'off-004', 'off-005', 'off-007'],
    metrics: { clicks: 89120, conversions: 3421, revenue: 52340, epc: 0.59 },
  },
  {
    id: 'aff-005',
    name: 'James Park',
    email: 'james.p@leadgen.co',
    company: 'LeadGen Co',
    trackingId: 'LGC2024',
    status: 'active',
    joinedAt: daysAgo(120),
    balance: 3456.90,
    assignedOffers: ['off-002', 'off-004', 'off-008'],
    metrics: { clicks: 23450, conversions: 876, revenue: 15430, epc: 0.66 },
  },
  {
    id: 'aff-006',
    name: 'Lisa Martinez',
    email: 'lisa.m@affiliatepro.com',
    company: 'AffiliatePro',
    trackingId: 'AP2024',
    status: 'pending',
    joinedAt: daysAgo(5),
    balance: 0,
    assignedOffers: [],
    metrics: { clicks: 0, conversions: 0, revenue: 0, epc: 0 },
  },
  {
    id: 'aff-007',
    name: 'David Kim',
    email: 'david.k@blockeduser.com',
    company: 'Blocked Media',
    trackingId: 'BM2024',
    status: 'blocked',
    joinedAt: daysAgo(200),
    balance: 1234.50,
    assignedOffers: ['off-001'],
    metrics: { clicks: 12340, conversions: 234, revenue: 4560, epc: 0.37 },
  },
  {
    id: 'aff-008',
    name: 'Rachel Green',
    email: 'rachel.g@performanceads.io',
    company: 'Performance Ads',
    trackingId: 'PA2024',
    status: 'active',
    joinedAt: daysAgo(90),
    balance: 5678.40,
    assignedOffers: ['off-001', 'off-002', 'off-003', 'off-005'],
    metrics: { clicks: 56780, conversions: 2134, revenue: 38450, epc: 0.68 },
  },
]

// Tracking Events
export const trackingEvents: TrackingEvent[] = [
  {
    id: 'evt-001',
    type: 'conversion',
    affiliateId: 'aff-001',
    affiliateName: 'Alex Thompson',
    offerId: 'off-001',
    offerName: 'Premium VPN Annual',
    timestamp: minutesAgo(5),
    ip: '192.168.1.xxx',
    country: 'United States',
    countryCode: 'US',
    device: 'Desktop',
    browser: 'Chrome',
    payout: 45.00,
    status: 'approved',
    subId: 'landing-v2',
  },
  {
    id: 'evt-002',
    type: 'click',
    affiliateId: 'aff-002',
    affiliateName: 'Sarah Chen',
    offerId: 'off-002',
    offerName: 'Crypto Trading Platform',
    timestamp: minutesAgo(12),
    ip: '10.0.0.xxx',
    country: 'United Kingdom',
    countryCode: 'GB',
    device: 'Mobile',
    browser: 'Safari',
    payout: 0,
    status: 'pending',
    referrer: 'facebook.com',
  },
  {
    id: 'evt-003',
    type: 'conversion',
    affiliateId: 'aff-004',
    affiliateName: 'Emily Watson',
    offerId: 'off-003',
    offerName: 'Online Course Bundle',
    timestamp: minutesAgo(23),
    ip: '172.16.0.xxx',
    country: 'Canada',
    countryCode: 'CA',
    device: 'Desktop',
    browser: 'Firefox',
    payout: 18.00,
    status: 'approved',
    subId: 'email-campaign',
  },
  {
    id: 'evt-004',
    type: 'conversion',
    affiliateId: 'aff-003',
    affiliateName: 'Mike Rodriguez',
    offerId: 'off-005',
    offerName: 'Mobile Game Install',
    timestamp: minutesAgo(34),
    ip: '203.0.113.xxx',
    country: 'Australia',
    countryCode: 'AU',
    device: 'Mobile',
    browser: 'Chrome',
    payout: 2.50,
    status: 'pending',
  },
  {
    id: 'evt-005',
    type: 'click',
    affiliateId: 'aff-005',
    affiliateName: 'James Park',
    offerId: 'off-004',
    offerName: 'Health Supplements',
    timestamp: minutesAgo(45),
    ip: '198.51.100.xxx',
    country: 'Germany',
    countryCode: 'DE',
    device: 'Tablet',
    browser: 'Safari',
    payout: 0,
    status: 'pending',
    referrer: 'google.com',
  },
  {
    id: 'evt-006',
    type: 'conversion',
    affiliateId: 'aff-008',
    affiliateName: 'Rachel Green',
    offerId: 'off-002',
    offerName: 'Crypto Trading Platform',
    timestamp: hoursAgo(1),
    ip: '192.0.2.xxx',
    country: 'United States',
    countryCode: 'US',
    device: 'Desktop',
    browser: 'Chrome',
    payout: 120.00,
    status: 'approved',
    subId: 'native-ads',
  },
  {
    id: 'evt-007',
    type: 'conversion',
    affiliateId: 'aff-001',
    affiliateName: 'Alex Thompson',
    offerId: 'off-003',
    offerName: 'Online Course Bundle',
    timestamp: hoursAgo(2),
    ip: '203.0.113.xxx',
    country: 'France',
    countryCode: 'FR',
    device: 'Mobile',
    browser: 'Safari',
    payout: 15.00,
    status: 'rejected',
  },
  {
    id: 'evt-008',
    type: 'click',
    affiliateId: 'aff-004',
    affiliateName: 'Emily Watson',
    offerId: 'off-007',
    offerName: 'Web Hosting Pro',
    timestamp: hoursAgo(3),
    ip: '198.51.100.xxx',
    country: 'Netherlands',
    countryCode: 'NL',
    device: 'Desktop',
    browser: 'Firefox',
    payout: 0,
    status: 'pending',
    referrer: 'twitter.com',
  },
  {
    id: 'evt-009',
    type: 'conversion',
    affiliateId: 'aff-002',
    affiliateName: 'Sarah Chen',
    offerId: 'off-001',
    offerName: 'Premium VPN Annual',
    timestamp: hoursAgo(4),
    ip: '192.168.1.xxx',
    country: 'United States',
    countryCode: 'US',
    device: 'Desktop',
    browser: 'Edge',
    payout: 45.00,
    status: 'approved',
    subId: 'youtube-review',
  },
  {
    id: 'evt-010',
    type: 'conversion',
    affiliateId: 'aff-005',
    affiliateName: 'James Park',
    offerId: 'off-008',
    offerName: 'Insurance Quotes',
    timestamp: hoursAgo(5),
    ip: '10.0.0.xxx',
    country: 'United States',
    countryCode: 'US',
    device: 'Mobile',
    browser: 'Chrome',
    payout: 15.00,
    status: 'approved',
  },
]

// Payouts
export const payouts: Payout[] = [
  {
    id: 'pay-001',
    affiliateId: 'aff-002',
    affiliateName: 'Sarah Chen',
    amount: 5000.00,
    status: 'pending',
    method: 'PayPal',
    requestedAt: daysAgo(2),
  },
  {
    id: 'pay-002',
    affiliateId: 'aff-004',
    affiliateName: 'Emily Watson',
    amount: 3500.00,
    status: 'processing',
    method: 'Wire Transfer',
    requestedAt: daysAgo(5),
  },
  {
    id: 'pay-003',
    affiliateId: 'aff-001',
    affiliateName: 'Alex Thompson',
    amount: 2500.00,
    status: 'paid',
    method: 'PayPal',
    requestedAt: daysAgo(10),
    processedAt: daysAgo(7),
  },
  {
    id: 'pay-004',
    affiliateId: 'aff-008',
    affiliateName: 'Rachel Green',
    amount: 4200.00,
    status: 'paid',
    method: 'Crypto',
    requestedAt: daysAgo(15),
    processedAt: daysAgo(12),
  },
  {
    id: 'pay-005',
    affiliateId: 'aff-003',
    affiliateName: 'Mike Rodriguez',
    amount: 1800.00,
    status: 'paid',
    method: 'Payoneer',
    requestedAt: daysAgo(20),
    processedAt: daysAgo(17),
  },
  {
    id: 'pay-006',
    affiliateId: 'aff-005',
    affiliateName: 'James Park',
    amount: 2000.00,
    status: 'rejected',
    method: 'PayPal',
    requestedAt: daysAgo(8),
    notes: 'Minimum threshold not met',
  },
  {
    id: 'pay-007',
    affiliateId: 'aff-001',
    affiliateName: 'Alex Thompson',
    amount: 3200.00,
    status: 'paid',
    method: 'Wire Transfer',
    requestedAt: daysAgo(30),
    processedAt: daysAgo(27),
  },
  {
    id: 'pay-008',
    affiliateId: 'aff-002',
    affiliateName: 'Sarah Chen',
    amount: 4500.00,
    status: 'paid',
    method: 'PayPal',
    requestedAt: daysAgo(35),
    processedAt: daysAgo(32),
  },
]

// Top Performers (for dashboard)
export const topAffiliates: TopPerformer[] = affiliates
  .filter((a) => a.status === 'active')
  .sort((a, b) => b.metrics.revenue - a.metrics.revenue)
  .slice(0, 5)
  .map((a) => ({
    id: a.id,
    name: a.name,
    revenue: a.metrics.revenue,
    conversions: a.metrics.conversions,
    change: Math.round((Math.random() - 0.3) * 30 * 10) / 10,
  }))

export const topOffers: TopPerformer[] = offers
  .filter((o) => o.status === 'active')
  .sort((a, b) => b.metrics.conversions - a.metrics.conversions)
  .slice(0, 5)
  .map((o) => ({
    id: o.id,
    name: o.name,
    revenue: o.metrics.revenue,
    conversions: o.metrics.conversions,
    change: Math.round((Math.random() - 0.3) * 30 * 10) / 10,
  }))

// Recent Activity
export const recentActivity: RecentActivity[] = [
  {
    id: 'act-001',
    type: 'conversion',
    message: 'Alex Thompson converted on Premium VPN Annual',
    timestamp: minutesAgo(5),
    amount: 45.00,
  },
  {
    id: 'act-002',
    type: 'signup',
    message: 'Lisa Martinez joined as a new affiliate',
    timestamp: minutesAgo(35),
  },
  {
    id: 'act-003',
    type: 'payout',
    message: 'Payout of $5,000 requested by Sarah Chen',
    timestamp: hoursAgo(2),
    amount: 5000.00,
  },
  {
    id: 'act-004',
    type: 'conversion',
    message: 'Rachel Green converted on Crypto Trading Platform',
    timestamp: hoursAgo(3),
    amount: 120.00,
  },
  {
    id: 'act-005',
    type: 'offer',
    message: 'Mobile Game Install offer reached 8,000 conversions',
    timestamp: hoursAgo(5),
  },
  {
    id: 'act-006',
    type: 'conversion',
    message: 'Emily Watson converted on Online Course Bundle',
    timestamp: hoursAgo(6),
    amount: 18.00,
  },
  {
    id: 'act-007',
    type: 'payout',
    message: 'Payout of $3,500 approved for Emily Watson',
    timestamp: hoursAgo(8),
    amount: 3500.00,
  },
]

// Utility functions
export const getOfferById = (id: string) => offers.find((o) => o.id === id)
export const getAffiliateById = (id: string) => affiliates.find((a) => a.id === id)

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)

export const formatNumber = (num: number) =>
  new Intl.NumberFormat('en-US').format(num)

export const formatPercent = (num: number) =>
  `${num >= 0 ? '+' : ''}${num.toFixed(1)}%`
