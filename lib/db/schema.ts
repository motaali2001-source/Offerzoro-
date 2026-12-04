import { pgTable, text, timestamp, boolean, serial, decimal, integer, jsonb } from 'drizzle-orm/pg-core'

// --- Better Auth required tables -------------------------------------------
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  role: text('role').notNull().default('publisher'),
  banned: boolean('banned').default(false),
  banReason: text('banReason'),
  banExpires: timestamp('banExpires'),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  impersonatedBy: text('impersonatedBy'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

// --- Affiliate Tracking Tables ---------------------------------------------

export const affiliate = pgTable('affiliate', {
  id: serial('id').primaryKey(),
  visibleAffId: text('visibleAffId'), // Public publisher ID: the account number, e.g. "122"
  legacyAffId: text('legacyAffId'), // The old "AFF-..." code, still accepted in old links
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  company: text('company'),
  website: text('website'),
  phone: text('phone'),
  addressLine1: text('addressLine1'),
  addressLine2: text('addressLine2'),
  city: text('city'),
  state: text('state'),
  postalCode: text('postalCode'),
  country: text('country'),
  taxId: text('taxId'),
  status: text('status').notNull().default('pending'),
  payoutMethod: text('payoutMethod').default('paypal'),
  payoutDetails: text('payoutDetails'),
  // Publisher's own postback (S2S) URL. The platform fires a server-to-server
  // call to this URL when a conversion is approved. Supports macros like
  // {click_id} {payout} {offer_id} {txn_id} {status} {currency}.
  postbackUrl: text('postbackUrl'),
  commission: decimal('commission', { precision: 5, scale: 2 }).notNull().default('10.00'),
  pendingBalance: decimal('pendingBalance', { precision: 16, scale: 4 }).default('0'),
  approvedBalance: decimal('approvedBalance', { precision: 16, scale: 4 }).default('0'),
  balance: decimal('balance', { precision: 16, scale: 4 }).notNull().default('0'),
  totalEarnings: decimal('totalEarnings', { precision: 16, scale: 4 }).notNull().default('0'),
  totalClicks: integer('totalClicks').notNull().default(0),
  totalConversions: integer('totalConversions').notNull().default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const offer = pgTable('offer', {
  id: serial('id').primaryKey(),
  externalId: text('externalId'), // External API offer ID (e.g., AdBreakMedia ID)
  externalSource: text('externalSource'), // 'adbreak', 'internal', etc.
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  url: text('url').notNull(),
  previewUrl: text('previewUrl'),
  image: text('image'),
  category: text('category').notNull().default('other'),
  subCategory: text('subCategory').array().default([]),
  status: text('status').notNull().default('draft'),
  payoutType: text('payoutType').notNull().default('cpa'), // cpa, cpi, cpe
  payoutAmount: decimal('payoutAmount', { precision: 16, scale: 4 }).notNull().default('0'),
  // Per-offer percentage the PLATFORM keeps from this offer's payout (0-100).
  // NULL means "use the platform-wide default_publisher_cut_percent setting".
  // Publisher net = payoutAmount * (1 - resolvedCut/100).
  publisherCutPercent: decimal('publisherCutPercent', { precision: 5, scale: 2 }),
  conversionGoal: text('conversionGoal').default('sale'),
  conversionEvents: jsonb('conversionEvents').default([]), // Array of {id, action, payout}
  countries: text('countries').array().default([]),
  devices: text('devices').array().default([]), // android, ios, desktop
  allowedTrafficSources: text('allowedTrafficSources').array().default([]),
  dailyCap: integer('dailyCap'),
  totalCap: integer('totalCap'),
  startDate: timestamp('startDate'),
  endDate: timestamp('endDate'),
  requiresApproval: boolean('requiresApproval').notNull().default(false),
  epc: decimal('epc', { precision: 10, scale: 4 }).default('0'),
  popularity: integer('popularity').default(0),
  totalClicks: integer('totalClicks').notNull().default(0),
  totalConversions: integer('totalConversions').notNull().default(0),
  totalRevenue: decimal('totalRevenue', { precision: 16, scale: 4 }).notNull().default('0'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const affiliateOffer = pgTable('affiliate_offer', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  affiliateId: integer('affiliateId').notNull(),
  offerId: integer('offerId').notNull(),
  customCommission: decimal('customCommission', { precision: 5, scale: 2 }),
  trackingLink: text('trackingLink').notNull(),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const click = pgTable('click', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  affiliateId: integer('affiliateId').notNull(),
  offerId: integer('offerId').notNull(),
  clickId: text('clickId').notNull().unique(),
  // The publisher's OWN click identifier passed on the tracking link
  // (?click_id=...). We echo this back verbatim in the outbound postback so the
  // publisher can reconcile the conversion in their own tracker.
  publisherClickId: text('publisherClickId'),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  country: text('country'),
  city: text('city'),
  device: text('device'),
  browser: text('browser'),
  os: text('os'),
  referrer: text('referrer'),
  subId1: text('subId1'),
  subId2: text('subId2'),
  subId3: text('subId3'),
  subId4: text('subId4'),
  subId5: text('subId5'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const conversion = pgTable('conversion', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  affiliateId: integer('affiliateId').notNull(),
  offerId: integer('offerId').notNull(),
  clickId: text('clickId').notNull(),
  // Publisher's own click identifier, carried over from the click so it can be
  // echoed back in the outbound postback ({publisher_click_id} macro).
  publisherClickId: text('publisherClickId'),
  transactionId: text('transactionId'),
  status: text('status').notNull().default('pending'),
  revenue: decimal('revenue', { precision: 16, scale: 4 }).notNull().default('0'),
  payout: decimal('payout', { precision: 16, scale: 4 }).notNull().default('0'),
  currency: text('currency').notNull().default('USD'),
  country: text('country'),
  ipAddress: text('ipAddress'),
  // Network (e.g. AdBreak Media) conversion details captured from the postback.
  offerName: text('offerName'), // OFFER_NAME from the network
  externalOfferId: text('externalOfferId'), // OFFER_ID as shown on the network dashboard
  externalUserId: text('externalUserId'), // YOUR_USER_ID reported by the network
  sub1: text('sub1'), // SUB1 pass-through param
  sub2: text('sub2'), // SUB2 pass-through param
  sub3: text('sub3'), // SUB3 pass-through param
  sub4: text('sub4'), // SUB4 pass-through param
  sub5: text('sub5'), // SUB5 pass-through param
  rawPostback: text('rawPostback'), // full raw incoming query string (debug: identify network macro names)
  // Payout tier breakdown (for publisher postback and transparency).
  // publisherEarned = revenue - (revenue * platform cut %).
  // userReward = publisherEarned * (user payout % from offerwall config).
  publisherEarned: decimal('publisherEarned', { precision: 16, scale: 4 }),
  userReward: decimal('userReward', { precision: 12, scale: 2 }),
  // Outbound postback delivery tracking (to the publisher's own URL).
  postbackStatus: text('postbackStatus'), // null | 'pending' | 'sent' | 'failed' | 'skipped'
  postbackUrl: text('postbackUrl'), // the resolved URL that was called
  postbackResponse: text('postbackResponse'), // short status/response text for debugging
  postbackSentAt: timestamp('postbackSentAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const payout = pgTable('payout', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  affiliateId: integer('affiliateId').notNull(),
  amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
  currency: text('currency').notNull().default('USD'),
  method: text('method').notNull().default('paypal'),
  status: text('status').notNull().default('pending'),
  transactionId: text('transactionId'),
  // Payment destination details captured by admin at payment time
  // (e.g. PayPal email, bank/IBAN, crypto wallet address). Stored as JSON.
  payoutDetails: jsonb('payoutDetails'),
  notes: text('notes'),
  processedAt: timestamp('processedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Offer Request table - publishers apply for offers
export const offerRequest = pgTable('offer_request', {
  id: serial('id').primaryKey(),
  affiliateId: integer('affiliateId').notNull(),
  offerId: integer('offerId').notNull(),
  status: text('status').notNull().default('pending'),
  message: text('message'),
  adminNotes: text('adminNotes'),
  reviewedAt: timestamp('reviewedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Chargeback table - admin manages chargebacks
export const chargeback = pgTable('chargeback', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  conversionId: integer('conversionId').notNull(),
  affiliateId: integer('affiliateId').notNull(),
  offerId: integer('offerId').notNull(),
  amount: decimal('amount', { precision: 16, scale: 4 }).notNull(),
  reason: text('reason'),
  status: text('status').notNull().default('pending'),
  processedAt: timestamp('processedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Offerwall table - publishers create embeddable offerwalls
export const offerwall = pgTable('offerwall', {
  id: serial('id').primaryKey(),
  affiliateId: integer('affiliateId').notNull(),
  name: text('name').notNull().default('My Offerwall'),
  apiKey: text('apiKey').notNull().unique(),
  pointsPerDollar: integer('pointsPerDollar').notNull().default(100),
  // Custom reward unit name shown in the widget (e.g. Points, Coins, Gems, USD)
  currencyName: text('currencyName').notNull().default('Points'),
  publisherCutPercent: decimal('publisherCutPercent', { precision: 5, scale: 2 }).notNull().default('0'),
  // Percentage of publisher's earned amount that goes to end-user as reward (e.g. 80%).
  // Default 80%, publisher can adjust per offerwall. Used to calculate user_reward on conversion.
  userPayoutPercent: decimal('userPayoutPercent', { precision: 5, scale: 2 }).notNull().default('80'),
  // Postback URL for this offerwall (publisher receives webhook when conversions complete).
  // Includes macros like {user_reward}, {click_id}, {offer_id}, etc.
  postbackUrl: text('postbackUrl'),
  primaryColor: text('primaryColor').default('#10b981'),
  theme: text('theme').default('dark'),
  isActive: boolean('isActive').notNull().default(true),
  totalImpressions: integer('totalImpressions').notNull().default(0),
  totalClicks: integer('totalClicks').notNull().default(0),
  totalConversions: integer('totalConversions').notNull().default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Offerwall user click tracking
export const offerwallClick = pgTable('offerwall_click', {
  id: serial('id').primaryKey(),
  offerwallId: integer('offerwallId').notNull(),
  offerId: integer('offerId').notNull(),
  externalUserId: text('externalUserId').notNull(),
  ipAddress: text('ipAddress'),
  clickId: text('clickId').notNull(),
  status: text('status').notNull().default('clicked'),
  pointsAwarded: integer('pointsAwarded').default(0),
  // Full click attribution — who/where the end user came from so the publisher
  // can be identified and sub1/sub2 pass-through survives to the postback.
  userAgent: text('userAgent'),
  country: text('country'),
  city: text('city'),
  device: text('device'),
  browser: text('browser'),
  os: text('os'),
  referrer: text('referrer'),
  subId1: text('subId1'),
  subId2: text('subId2'),
  subId3: text('subId3'),
  subId4: text('subId4'),
  subId5: text('subId5'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  convertedAt: timestamp('convertedAt'),
})

// Offerwall network - admin-configured custom offerwall API integrations.
// Each row describes how to FETCH offers from a third-party network and how to
// VERIFY inbound conversion postbacks from that network.
export const offerwallNetwork = pgTable('offerwall_network', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(), // admin/owner who created it
  name: text('name').notNull(), // display name e.g. "AdGate Media"
  slug: text('slug').notNull().unique(), // url-safe identifier e.g. "adgate"
  isActive: boolean('isActive').notNull().default(true),

  // --- Offer fetching ---
  apiUrl: text('apiUrl').notNull(), // endpoint that returns the offer list (JSON)
  apiMethod: text('apiMethod').notNull().default('GET'),
  authType: text('authType').notNull().default('query'), // 'query' | 'header' | 'none'
  authParamName: text('authParamName'), // query/header name carrying the token
  authToken: text('authToken'), // the API key/token value
  extraParams: jsonb('extraParams').default({}), // extra query params { key: value }
  offersPath: text('offersPath'), // dot-path to the offers array, e.g. "data.offers"

  // Maps OUR offer fields -> the network's JSON keys (dot-paths allowed).
  fieldMap: jsonb('fieldMap').notNull().default({}),
  defaultCategory: text('defaultCategory').default('other'),

  // --- Inbound postback verification ---
  postbackToken: text('postbackToken').notNull(), // secret in the callback URL

  // --- Sync bookkeeping ---
  lastSyncedAt: timestamp('lastSyncedAt'),
  lastSyncStatus: text('lastSyncStatus'), // 'success' | 'error'
  lastSyncMessage: text('lastSyncMessage'),
  totalOffersSynced: integer('totalOffersSynced').notNull().default(0),
  totalConversions: integer('totalConversions').notNull().default(0),

  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Publisher risk review - review-only fraud workflow. Risk SCORES are computed
// on the fly from clicks/conversions/payouts; this table only stores the human
// review decision + audit trail per publisher. No enforcement/blocking here.
export const publisherRiskReview = pgTable('publisher_risk_review', {
  id: serial('id').primaryKey(),
  affiliateId: integer('affiliateId').notNull().unique(),
  // Snapshot of the score at the last review action (for audit history).
  lastScore: integer('lastScore').default(0),
  lastLevel: text('lastLevel').default('low'), // low | medium | high
  // Workflow status: open (needs review) | investigating | cleared | flagged | false_positive
  status: text('status').notNull().default('open'),
  assignee: text('assignee'), // admin user id
  notes: jsonb('notes').default([]), // Array of { id, author, message, createdAt }
  reviewedBy: text('reviewedBy'),
  reviewedAt: timestamp('reviewedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Platform settings - single-row global config (e.g. payout cut percentage)
export const platformSettings = pgTable('platform_settings', {
  id: integer('id').primaryKey().default(1),
  payoutCutPercent: decimal('payout_cut_percent', { precision: 5, scale: 2 }).notNull().default('0'),
  // Default percentage the PLATFORM keeps, applied to offers whose own
  // publisherCutPercent is NULL (e.g. old offers created before per-offer cuts).
  defaultPublisherCutPercent: decimal('default_publisher_cut_percent', { precision: 5, scale: 2 })
    .notNull()
    .default('0'),
  // Secret token embedded in the single global inbound postback URL given to
  // all advertisers/networks. Requests without this token are rejected.
  inboundPostbackToken: text('inbound_postback_token'),
  // Platform-wide default reward rate applied to newly created offerwalls.
  defaultPointsPerDollar: integer('default_points_per_dollar').notNull().default(100),
  // How offerwall conversions are handled: 'manual' (pending, admin approves)
  // or 'auto' (approved immediately on postback).
  offerwallApprovalMode: text('offerwall_approval_mode').notNull().default('manual'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

// Type exports
export type User = typeof user.$inferSelect
export type PlatformSettings = typeof platformSettings.$inferSelect
export type Affiliate = typeof affiliate.$inferSelect
export type Offer = typeof offer.$inferSelect
export type AffiliateOffer = typeof affiliateOffer.$inferSelect
export type Click = typeof click.$inferSelect
export type Conversion = typeof conversion.$inferSelect
export type Payout = typeof payout.$inferSelect
export type OfferRequest = typeof offerRequest.$inferSelect
export type Chargeback = typeof chargeback.$inferSelect
export type Offerwall = typeof offerwall.$inferSelect
export type OfferwallClick = typeof offerwallClick.$inferSelect
export type OfferwallNetwork = typeof offerwallNetwork.$inferSelect
export type PublisherRiskReview = typeof publisherRiskReview.$inferSelect
