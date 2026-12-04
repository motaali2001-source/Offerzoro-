# Offerwall Setup & Integration Guide

Complete documentation for setting up and integrating the OfferZoro Offerwall system.

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Project File Structure](#project-file-structure)
3. [System Overview](#system-overview)
4. [Architecture & Database Schema](#architecture--database-schema)
5. [Publisher Setup](#publisher-setup)
6. [Integration Methods](#integration-methods)
7. [API Reference](#api-reference)
8. [Tracking & Conversions](#tracking--conversions)
9. [Rewards Tracking System](#rewards-tracking-system)
10. [Iframe Integration](#iframe-integration)
11. [Admin Dashboard](#admin-dashboard)
12. [Troubleshooting](#troubleshooting)

---

## Quick Start

**For Publishers (30 seconds):**
1. Create an offerwall via Admin → Publishers → New Offerwall
2. Copy your API key: `aff_xxxxxxxxxxxxx`
3. Embed URL: `https://yoursite.com/offerwall/{apiKey}/{userId}`
4. Configure postback URL in networks to receive conversions
5. Approve conversions in Admin Dashboard

**For Developers:**
1. Offerwall URL: `/offerwall/[apiKey]/[userId]/page.tsx`
2. Widget component: `components/offerwall/offerwall-widget.tsx`
3. API endpoints: `app/api/offerwall/*`
4. Actions: `app/actions/offerwall.ts`
5. Database setup: `lib/db/schema.ts`

---

## Project File Structure

### Frontend Components
```
components/offerwall/
├── offerwall-widget.tsx              # Main offerwall UI (tabs: Offers/Rewards)
├── offerwall-rewards-tracker.tsx     # Rewards tab with real-time status
├── offerwall-iframe-embed.tsx        # Iframe integration helper
└── [other components]
```

### Pages & Routes
```
app/offerwall/
└── [apiKey]/[userId]/
    └── page.tsx                      # Offerwall landing page

app/api/offerwall/
├── offers/route.ts                   # GET - Fetch offers for user
├── click/route.ts                    # POST - Track offer click
├── balance/route.ts                  # GET - Check user balance
├── rewards/route.ts                  # GET - Get reward status/history
├── go/route.ts                       # POST - Redirect to offer
└── [other endpoints]
```

### Actions & Business Logic
```
app/actions/
├── offerwall.ts                      # Server actions for offerwall
│   ├── createOfferwall()
│   ├── getOfferwallConfig()
│   ├── trackOfferwallClick()
│   ├── getUserRewardStatus()
│   ├── getUserRewardHistory()
│   └── [more...]
└── tracking.ts                       # Conversion recording

app/api/postback/
├── route.ts                          # Global postback handler (AdBreak, Vortexwall, etc.)
└── [network-specific handlers]

app/api/networks/
└── [slug]/postback/route.ts          # Per-network postback handler
```

### Database & Configuration
```
lib/db/
├── schema.ts                         # Tables: offerwall, offerwallClick, conversion
└── [other database files]

lib/
├── offerwall-url.ts                  # URL generation helpers
├── offerwall-network.ts              # Network integration logic
└── publisher-postback.ts             # Postback processing
```

### Database Tables
- `offerwall` - Publisher instances with configuration
- `offerwallClick` - User click events with full tracking
- `conversion` - Completed offers pending approval
- `offerwallBalance` - Publisher earnings by currency

---

## System Overview

### What is the Offerwall?

The OfferZoro Offerwall is a monetization platform where publishers embed an interactive offer wall on their website or application. End users complete offers (surveys, app installs, etc.) in exchange for rewards (points, currency, in-game items), while publishers earn commissions on each completed offer.

### Key Features

- **Multi-offer catalog** - Display offers from multiple networks (AdBreak, Vortexwall, custom)
- **Real-time rewards tracking** - Users see earned points and conversion status
- **Flexible reward system** - Points per dollar configurable per publisher
- **Full tracking chain** - Campaign parameters (sub1-5) tracked through entire flow
- **Iframe & direct integration** - Embed anywhere or direct link
- **Admin approval workflow** - Pending→Approved→Paid conversion pipeline
- **Network postback integration** - Automatic conversion capture from networks

---

## Architecture & Database Schema

### Core Tables

#### `offerwall` - Publisher's offerwall instance
```sql
CREATE TABLE offerwall (
  id INTEGER PRIMARY KEY,
  affiliateId INTEGER NOT NULL,        -- Publisher/Affiliate ID
  name VARCHAR(255) NOT NULL,          -- Display name
  apiKey VARCHAR(255) UNIQUE NOT NULL, -- aff_* format, 32 chars
  pointsPerDollar DECIMAL(8,2),        -- Conversion rate: points earned per $1 payout
  currencyName VARCHAR(50),            -- "coins", "points", "gems", etc.
  primaryColor VARCHAR(7),              -- Hex color for UI
  theme VARCHAR(50),                    -- "dark", "light"
  publisherCutPercent DECIMAL(5,2),    -- Publisher's share of revenue (after network cut)
  createdAt TIMESTAMP,
  updatedAt TIMESTAMP
);
```

**Key Fields Explained:**
- `apiKey`: Unique identifier used in embed URLs. Example: `aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF`
- `pointsPerDollar`: If set to 100, a $1 payout = 100 points earned by the user
- `publisherCutPercent`: How much of network revenue goes to the publisher (typically 50-80%)

#### `offerwallClick` - Track user clicks on offers
```sql
CREATE TABLE offerwallClick (
  id INTEGER PRIMARY KEY,
  offerwallId INTEGER NOT NULL,       -- Which offerwall
  offerId INTEGER NOT NULL,           -- Offer being clicked
  externalUserId VARCHAR(255),        -- Your app's user ID
  ipAddress VARCHAR(45),               -- IPv4 or IPv6
  clickId VARCHAR(255) UNIQUE,         -- Tracking ID: ow_*
  status VARCHAR(50),                  -- "clicked", "converting", "converted"
  pointsAwarded INTEGER,               -- Points initially awarded
  userAgent VARCHAR(500),              -- Browser info
  country VARCHAR(2),                  -- GeoIP country code
  city VARCHAR(100),
  device VARCHAR(50),                  -- "mobile", "desktop", "tablet"
  browser VARCHAR(50),                 -- "Chrome", "Safari", etc.
  os VARCHAR(50),                      -- "iOS", "Windows", etc.
  referrer VARCHAR(500),               -- HTTP referrer
  subId1-5 VARCHAR(255),              -- Custom tracking parameters
  createdAt TIMESTAMP
);
```

#### `conversion` - Completed offers (pending admin approval)
```sql
CREATE TABLE conversion (
  id INTEGER PRIMARY KEY,
  userId INTEGER NOT NULL,             -- Offer owner (advertiser/admin)
  affiliateId INTEGER NOT NULL,        -- Publisher earning commission
  offerId INTEGER NOT NULL,
  clickId VARCHAR(255),                -- Links to offerwallClick
  transactionId VARCHAR(255),          -- Network's transaction ID
  status VARCHAR(50),                  -- "pending", "approved", "rejected", "chargeback"
  revenue DECIMAL(12,2),               -- Gross payout from network
  payout DECIMAL(12,2),                -- Publisher's share (after cuts)
  country VARCHAR(2),
  ipAddress VARCHAR(45),
  
  -- Tracking parameters from network postback or direct conversion
  externalUserId VARCHAR(255),         -- End-user ID from network
  externalOfferId VARCHAR(255),        -- Offer ID from network
  offerName VARCHAR(255),
  sub1-5 VARCHAR(255),                 -- Campaign tracking parameters
  rawPostback TEXT,                    -- Full postback query string for debugging
  publisherEarned DECIMAL(12,2),       -- Publisher's net earnings
  userReward DECIMAL(12,2),            -- Reward given to end-user
  
  createdAt TIMESTAMP,
  updatedAt TIMESTAMP
);
```

### Data Flow Diagram

```
Publisher Creates Offerwall
    ↓
Generates Embed URL: /offerwall/[apiKey]/[userId]?subid=campaign_123&country=US
    ↓
End-user Visits Offerwall Page
    ↓
OfferwallWidget Loads (React component)
    ├─ Fetches offers from /api/offerwall/offers
    ├─ User sees reward in points conversion
    └─ User clicks offer
        ↓
    Click Recorded → offerwallClick table
    ├─ clickId generated: ow_abc123def456
    ├─ Offer redirects to network with tracking parameters
    └─ Network shows offer to end-user
        ↓
    User Completes Offer
    ├─ Network sends postback: /api/postback?click_id=ow_abc123&status=approved&revenue=2.50
    └─ Conversion Created → conversion table (status: "pending")
        ↓
    Admin Reviews & Approves
    ├─ Publisher sees in "Rewards" tab (auto-polling every 10s)
    └─ Conversion status updated → "approved"
        ↓
    Publisher Receives Commission
    ├─ Balance updated in affiliate table
    └─ User's reward points recorded
```

---

## Publisher Setup

### Step 1: Create an Offerwall

**Via Publisher Dashboard:**
1. Login to your publisher account
2. Navigate to **Publisher → Offerwall**
3. Click **"Create Offerwall"**
4. Fill in:
   - **Name**: e.g., "My Game Monetization"
   - **Currency Name**: e.g., "Coins" (what users see)
   - **Points per Dollar**: e.g., 100 (1 USD = 100 points)
   - **Primary Color**: Hex color for buttons/UI
   - **Theme**: Dark or Light
5. Click **Create**

**Result:**
- Offerwall created with unique `apiKey` (e.g., `aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF`)
- Embed URL generated
- Configuration saved

### Step 2: Get Embed URL

After creation, the system generates your embed URL:

```
https://yoursite.com/offerwall/aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF/user_123456
```

**URL Parameters:**
- `[apiKey]`: Your offerwall's unique ID
- `[userId]`: End-user's ID in your system (string or number)
- `?subid=campaign_name`: Optional campaign tracking parameter
- `?country=US`: Optional country override (auto-detected if not provided)

---

## Integration Methods

### Method 1: Direct Link

Simplest integration - just link to the offerwall:

```html
<a href="https://yoursite.com/offerwall/aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF/user_123456?subid=social_promo">
  Earn Rewards!
</a>
```

**Use case:** Simple call-to-action on your website

---

### Method 2: Iframe Embed

Embed the offerwall directly on your page:

```html
<iframe 
  id="offerzoro-offerwall"
  src="https://yoursite.com/offerwall/aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF/user_123456?subid=embedded"
  width="100%"
  height="600"
  frameborder="0"
  style="border-radius: 8px;"
></iframe>

<script>
// Listen for offer click events from the iframe
window.addEventListener('message', (event) => {
  if (event.data.type === 'offerwall:offer_clicked') {
    console.log('Offer clicked:', event.data.offer);
    console.log('Tracking ID:', event.data.clickId);
    // Your custom logic here (log events, track conversions, etc.)
  }
  
  if (event.data.type === 'offerwall:error') {
    console.error('Offerwall error:', event.data.message);
  }
});
</script>
```

**Iframe postMessage Events:**

When user interacts with the offerwall (running in iframe mode):

```javascript
{
  type: 'offerwall:offer_clicked',
  offer: {
    id: 123,
    name: 'Survey: Your Favorite Games',
    points: 50,
    payout: 0.50
  },
  clickId: 'ow_abc123def456xyz789',
  redirectUrl: 'https://offer-network.com/survey?click_id=...'
}
```

---

### Method 3: React Component

For React apps, use the offerwall as a component:

```jsx
import { OfferwallWidget } from '@/components/offerwall/offerwall-widget'

export function MyRewardsPage() {
  const userId = 'user_' + currentUser.id
  const apiKey = 'aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF'
  
  return (
    <div>
      <h1>Earn Rewards</h1>
      <OfferwallWidget 
        apiKey={apiKey}
        userId={userId}
        subId="react_app_promo"
        country="US"
      />
    </div>
  )
}
```

---

## API Reference

### Public Endpoints (No authentication)

#### GET `/api/offerwall/offers`

Fetch available offers for an offerwall instance.

**Query Parameters:**
```
GET /api/offerwall/offers?api_key=aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF&country=US
```

- `api_key` (required): Your offerwall API key
- `country` (optional): ISO 2-letter country code for filtering

**Response:**
```json
{
  "success": true,
  "offers": [
    {
      "id": 123,
      "name": "Survey: Your Favorite Games",
      "payoutAmount": "0.50",
      "payoutType": "CPA",
      "image": "https://...",
      "points": 50,
      "category": "survey",
      "avgCompletionTime": "5-10 mins",
      "cvr": 15.5,
      "clicks": 1200,
      "conversions": 186
    }
  ],
  "stats": {
    "totalOffers": 48,
    "availableOffers": 48
  }
}
```

#### POST `/api/offerwall/click`

Record when a user clicks on an offer. Automatically called by the widget.

**Request Body:**
```json
{
  "api_key": "aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF",
  "user_id": "user_123456",
  "offer_id": 123,
  "sub1": "campaign_id",
  "sub2": "placement",
  "sub3": "traffic_source",
  "device": "mobile",
  "browser": "Chrome",
  "os": "iOS"
}
```

**Response:**
```json
{
  "success": true,
  "clickId": "ow_abc123def456xyz789",
  "redirectUrl": "https://offer-network.com/survey?click_id=ow_abc123..."
}
```

#### GET `/api/offerwall/rewards`

Get user's earned rewards status (approved, pending, total).

**Query Parameters:**
```
GET /api/offerwall/rewards?api_key=aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF&user_id=user_123456
```

**Response:**
```json
{
  "success": true,
  "rewards": {
    "totalPoints": 1250,
    "approvedPoints": 1000,
    "pendingPoints": 250,
    "conversions": [
      {
        "id": 456,
        "offerId": 123,
        "offerName": "Survey: Your Favorite Games",
        "points": 50,
        "status": "approved",
        "createdAt": "2024-07-11T14:23:00Z"
      }
    ]
  }
}
```

---

### Network Postback Endpoints

#### Postback URL Format

Networks send conversion results to:
```
https://yoursite.com/api/postback?click_id=ow_abc123&status=approved&revenue=2.50&sub1=campaign_id&sub2=placement
```

**Standard Parameters Captured:**
- `click_id`: Your tracking ID from the click
- `status`: "approved", "rejected", or "chargeback"
- `revenue`: Gross payout in USD
- `payout`: Network's commission to publisher
- `transaction_id`: Network's internal transaction ID
- `sub1-5`: Your custom parameters passed through
- `user_id`: End-user identifier from network
- `offer_id`: Offer ID from network
- `ip_address`: IP address of the converter
- `country`: Country code

---

## Tracking & Conversions

### Campaign Tracking Parameters

Track campaigns using `sub1` through `sub5`:

```
/offerwall/aff_k7m9xQ2pL4nR6sT8v1wX3yZ5aB9cD2eF/user_123456
  ?subid=campaign_2024_summer
  &sub2=instagram_ads
  &sub3=us_east
  &sub4=premium_placement
  &sub5=july_campaign
```

All parameters are:
- Stored in `offerwallClick` table
- Passed through to network in redirect URL
- Captured in network postback
- Available in conversion details
- Visible in publisher reports

### Conversion Lifecycle

```
1. USER CLICKS
   ├─ offerwallClick created: status="clicked"
   ├─ clickId generated: ow_abc123...
   └─ All tracking params (sub1-5) stored

2. REDIRECT TO NETWORK
   ├─ User sent to offer network
   └─ All parameters included in redirect URL

3. USER COMPLETES OFFER
   └─ Network approves conversion

4. NETWORK SENDS POSTBACK
   ├─ conversion record created: status="pending"
   ├─ revenue, payout, and network data stored
   └─ publisherCutPercent applied to calculate publisher earnings

5. ADMIN APPROVAL (Optional)
   ├─ Admin reviews pending conversions
   ├─ Clicks approve/reject button
   └─ conversion status changed: "approved" or "rejected"

6. PUBLISHER RECEIVES PAYMENT
   ├─ affiliate.balance updated with payout amount
   └─ Publisher sees reward in "Rewards" tab
```

### Real-Time Status Tracking

Publishers see real-time reward status in the **Rewards Tab**:

```
┌─────────────────────────────────────┐
│ OFFERS        │ REWARDS             │  ← Tab Navigation
├─────────────────────────────────────┤
│ Total Points:    1,250              │
│ ✓ Approved:      1,000              │
│ ⏳ Pending:       250               │
├─────────────────────────────────────┤
│ Reward History:                     │
│ ✓ Survey Completed    50 pts  →  $0.50 │
│ ⏳ App Install        100 pts →  $1.00  │
│    (Approved in 2-3 days)            │
└─────────────────────────────────────┘
```

**Auto-polling:** Rewards tab fetches latest status every 10 seconds

---

## Rewards Tracking System

The offerwall widget includes a real-time Rewards tab where users can track their earnings and see conversion status.

### Rewards Tab Features

**Location:** Integrated into `offerwall-widget.tsx` with tab navigation (Offers | Rewards)

**Component:** `OfferwallRewardsTracker` (`components/offerwall/offerwall-rewards-tracker.tsx`)

**Real-Time Metrics:**
- **Total Points:** All points earned (approved + pending)
- **Approved Points:** Points from confirmed conversions
- **Pending Points:** Points awaiting admin approval

**Conversion Status Display:**
- ✅ Green - Approved (payment pending)
- ⏳ Amber - Pending admin review
- ❌ Red - Rejected or chargebacked

### How It Works

1. **User clicks offer** → Displayed as "✓ Offer Clicked" animation
2. **Click recorded** in `offerwallClick` table with tracking data
3. **Network sends postback** with conversion result
4. **Conversion created** in `conversion` table with status: "pending"
5. **Admin approves** → Status changes to "approved"
6. **Rewards Tab updates** (auto-polled every 10 seconds)

### Implementation

**Rewards fetching endpoint:**
```
GET /api/offerwall/rewards?api_key={apiKey}&user_id={userId}
```

**Response:**
```json
{
  "totalPoints": 1250,
  "approvedPoints": 1000,
  "pendingPoints": 250,
  "history": [
    {
      "id": 456,
      "offerId": 123,
      "offerName": "Survey: Your Favorite Games",
      "payout": 0.50,
      "points": 50,
      "status": "approved",
      "createdAt": "2024-07-11T14:23:00Z"
    }
  ]
}
```

**Auto-polling logic:**
- Client polls every 10 seconds
- Shows loading states during fetch
- Smooth animations for status transitions
- Offline-friendly (caches last known state)

### Customization

**Change polling interval** in `offerwall-rewards-tracker.tsx`:
```typescript
const POLL_INTERVAL = 10000; // milliseconds
```

**Change color scheme** via accent color theme settings in offerwall config

---

## Iframe Integration

The offerwall can be embedded in an iframe on any website with cross-origin messaging support.

### Iframe Setup

**HTML:**
```html
<iframe 
  id="offerzoro-offerwall"
  src="https://yoursite.com/offerwall/aff_xxxxx/user123"
  style="width: 100%; height: 600px; border: none;"
  allow="geolocation; camera; microphone"
></iframe>
```

### PostMessage Events

When an offer is clicked, the iframe sends events to the parent window:

**Offer Clicked Event:**
```javascript
window.addEventListener('message', (event) => {
  if (event.data.type === 'offerwall:offer_clicked') {
    console.log('Offer clicked:', event.data.offer);
    console.log('Click ID:', event.data.clickId);
    console.log('Redirect URL:', event.data.redirectUrl);
    
    // Handle redirect (optional)
    if (event.data.redirectUrl) {
      window.open(event.data.redirectUrl, '_blank');
    }
  }
});
```

**Error Event:**
```javascript
if (event.data.type === 'offerwall:error') {
  console.error('Offerwall error:', event.data.message);
}
```

### Implementation Details

**Component:** `OfferwallWidget` (`components/offerwall/offerwall-widget.tsx`)

**Props:**
```typescript
interface OfferwallWidgetProps {
  apiKey: string;           // aff_xxxxx format
  userId: string;           // Your user ID
  subId?: string;           // Optional campaign ID
  country?: string;         // Optional country override
  isIframe?: boolean;       // Enable iframe mode
  onPostMessage?: (data: any) => void; // Handle events
}
```

**When to use iframe mode:**
- Embedding on third-party websites
- Cross-domain monetization
- Multi-frame applications
- SPA with dynamic iframes

**Security Notes:**
- postMessage uses `*` origin (consider restricting to specific origin)
- Origin validation should be done on parent page
- User IDs are public in URL (don't include sensitive data)
- Always use HTTPS in production

### Testing Iframe Integration

```html
<!DOCTYPE html>
<html>
<head><title>Offerwall Iframe Test</title></head>
<body>
  <h1>Offerwall Test</h1>
  <iframe 
    id="offerwall"
    src="https://yoursite.com/offerwall/aff_abc123/testuser123"
    style="width: 100%; height: 600px; border: 1px solid #ccc;"
  ></iframe>

  <script>
    window.addEventListener('message', (event) => {
      console.log('Message from offerwall:', event.data);
    });
  </script>
</body>
</html>
```

---

## Admin Dashboard

### Admin Features

**Offerwall Management:**
- View all published offerwalls
- See performance metrics (impressions, clicks, conversions)
- Configure network integrations
- Manage offer catalog

**Conversion Approval Workflow:**
1. Network sends conversions → stored as "pending"
2. Admin reviews in `/dashboard/conversions`
3. Admin clicks "Approve" or "Reject"
4. Status changes → publisher receives payment (if approved)
5. Publisher sees updated balance and reward status

**Network Configuration:**
- AdBreak: API key + postback URL
- Vortexwall: API key + postback URL
- Custom networks: Configure postback parameters

---

## Troubleshooting

### Issue: "Couldn't load offers"

**Causes:**
1. Invalid API key
2. Offerwall disabled or deleted
3. API rate limit hit
4. Network connectivity issue

**Solution:**
- Verify API key is correct
- Check offerwall exists in publisher dashboard
- Check browser console for network errors
- Try accessing `/api/offerwall/offers?api_key=YOUR_KEY` directly

### Issue: Conversions show as "Pending" forever

**Causes:**
1. Network postback not configured correctly
2. Postback URL is incorrect or unreachable
3. Network parameters not matching

**Solution:**
- Verify postback URL in network settings
- Check network is sending postback (look in logs)
- Ensure `click_id` parameter matches your tracking ID
- Test postback manually: `curl "https://yoursite.com/api/postback?click_id=test&status=approved&revenue=1.00"`

### Issue: Rewards not showing in tab

**Causes:**
1. User ID mismatch
2. Conversions not created
3. Cache not updated

**Solution:**
- Verify user ID matches across all URLs
- Check offerwallClick table has records
- Hard refresh browser (Ctrl+Shift+R)
- Check browser console for JS errors

### Issue: Points not calculating correctly

**Cause:** `pointsPerDollar` set incorrectly

**Solution:**
- Formula: `Points = Revenue × pointsPerDollar`
- Example: $0.50 revenue × 100 pointsPerDollar = 50 points
- Adjust in offerwall settings

---

## Security Best Practices

1. **Protect API Keys:** Never expose in client-side code
2. **Validate User IDs:** Ensure users can't access other users' data
3. **HTTPS Only:** Use HTTPS for all offerwall URLs
4. **Postback Validation:** Verify network identity before processing
5. **Rate Limiting:** Implement rate limits on API endpoints
6. **Audit Logs:** Log all conversions and approvals

---

## Support & Resources

- **Publisher Documentation:** See Publisher Dashboard → Help
- **API Errors:** Check console for detailed error messages
- **Network Issues:** Contact network provider support
- **Technical Support:** Email support@offerzoro.com

