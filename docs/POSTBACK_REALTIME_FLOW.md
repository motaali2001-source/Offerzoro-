# Real-Time Postback Flow - Complete Guide

## Scenario: User Completes 1700 Points Offer

This document explains exactly how the postback is fired in real-time when a user completes an offer.

---

## Step-by-Step Real-Time Flow

### **Step 1: User Clicks Offer (Redirect)**
**Endpoint**: `/api/track/click`
**When**: User clicks "Complete Offer" button on offerwall

```
User Browser → Click Offer Button
                    ↓
             /api/track/click
                    ↓
Creates: offerwallClick record {
  id: 123
  clickId: "abc-123-def" (unique tracking ID)
  offerId: 15
  offerwallId: 5
  affiliateId: "pub-001"
  externalUserId: "user-789"
  status: "clicked"
  pointsAwarded: null (not yet)
  createdAt: now
}
                    ↓
Redirect to offer URL with tracking params:
https://offer-network.com/complete?
  sub1={affiliateId}
  sub2={clickId}
  user_id={externalUserId}
```

**What's captured:**
- ✅ Offer ID (15)
- ✅ Click ID (abc-123-def) - unique identifier
- ✅ Affiliate/Publisher ID
- ✅ User ID from client

---

### **Step 2: User Completes Offer on Network**
**When**: User finishes offer (installs app, completes survey, signs up, etc.)
**Where**: On GemiAd/AdBreak/Network's servers

```
User completes offer
on external network
         ↓
Network records:
- User completed task
- 1700 points worth $15
- Transaction ID: txn-999
```

---

### **Step 3: Network Fires Postback to YOU (REAL-TIME)**
**Endpoint**: `/api/offerwall/postback`
**When**: Immediately after user completes offer
**How**: Network calls YOUR postback URL with conversion data

```
Network's servers
         ↓
HTTP GET/POST to:
https://offerzoro.com/api/offerwall/postback?
  click_id=abc-123-def&
  payout=15.00&
  txn_id=txn-999&
  status=converted
         ↓
Your Backend Processes (IN REAL-TIME - Milliseconds)
```

---

### **Step 4: Your System Processes Postback (Real-Time)**

**File**: `/app/api/offerwall/postback/route.ts`

#### A. Lookup Click Record
```javascript
Query: SELECT * FROM offerwallClick 
       WHERE clickId = "abc-123-def"

Result: {
  id: 123,
  clickId: "abc-123-def",
  offerId: 15,
  offerwallId: 5,
  affiliateId: "pub-001",
  externalUserId: "user-789",
  status: "clicked"
}
```

#### B. Lookup Offer Details
```javascript
Query: SELECT * FROM offer WHERE id = 15

Result: {
  id: 15,
  name: "1700 Points Offer",
  payoutAmount: "15.00",
  externalSource: "gemiad", // API offer
  status: "active"
}
```

#### C. Calculate Payout (With Cuts for External)
```javascript
Gross Payout: $15.00 (from GemiAd)
Is External Source? YES (gemiad)

Calculate Cuts:
- Admin Cut: 10% = -$1.50
- After Admin: $13.50
- Publisher Cut: 0% = -$0
- Final Publisher Payout: $13.50

OR if it were manual offer (no cuts):
- Final Publisher Payout: $15.00
```

#### D. Calculate Points
```javascript
pointsPerDollar: 100 (config)
Publisher Payout: $13.50
Points to Award: 13.50 × 100 = 1350 points
```

---

### **Step 5: Database Updates (Real-Time - Milliseconds)**

**Update 1: Mark Click as Converted**
```javascript
UPDATE offerwallClick
SET status = "converted",
    pointsAwarded = 1350,
    convertedAt = NOW()
WHERE id = 123
```

**Update 2: Increment Offerwall Conversions**
```javascript
UPDATE offerwall
SET totalConversions = totalConversions + 1
WHERE id = 5
```

**Update 3: Create Conversion Record**
```javascript
INSERT INTO conversion {
  userId: "admin-user",       // Offer owner
  affiliateId: "pub-001",     // Publisher
  offerId: 15,
  clickId: "abc-123-def",
  revenue: "15.00",           // Gross
  payout: "13.50",            // Publisher gets (after cuts)
  transactionId: "txn-999",
  status: "pending",          // Admin approval required
  ipAddress: "203.0.113.42"
}
```

**Update 4: Credit Publisher's Pending Balance**
```javascript
UPDATE affiliate
SET pendingBalance = pendingBalance + 13.50,
    totalEarnings = totalEarnings + 13.50,
    totalConversions = totalConversions + 1
WHERE id = "pub-001"
```

---

### **Step 6: Response Back to Network (Real-Time)**
```javascript
Network receives:
{
  success: true,
  message: "Conversion recorded",
  data: {
    clickId: "abc-123-def",
    offerId: 15,
    offerName: "1700 Points Offer",
    pointsAwarded: 1350,
    revenue: "15.00",
    payout: "13.50",
    externalSource: "gemiad",
    status: "converted"
  }
}
```

---

### **Step 7: Publisher Postback Callback (Real-Time)**

**When Enabled**: If publisher configured their postback URL
**File**: Publisher's system receives the callback

```
If Publisher URL is: https://publisher.com/conversion

Your system calls:
https://publisher.com/conversion?
  click_id=abc-123-def&
  offer_id=15&
  offer_name=1700%20Points%20Offer&
  payout=13.50&
  revenue=15.00&
  status=approved&
  aff_id=pub-001&
  points_awarded=1350&
  currency=USD&
  timestamp=2024-01-15T10:30:45Z

Publisher's system receives notification
and can credit their user with 1350 points
```

---

### **Step 8: User Sees Updated Balance (Real-Time)**

**Browser**: User's offerwall refreshes
- Points Updated: 1350 points added ✓
- Pending Balance: Shown to user ✓
- Admin Approval: Required before withdrawal ✓

---

## Timeline Summary

| Step | Time | Action |
|------|------|--------|
| 1 | T+0ms | User clicks offer → tracked with click_id |
| 2 | T+5s to T+5min | User completes offer on external network |
| 3 | T+5min + 100ms | Network fires postback to your API |
| 4 | T+5min + 150ms | Your system processes (lookup + calc) |
| 5 | T+5min + 180ms | Database updated (4 tables) |
| 6 | T+5min + 200ms | Response sent back to network ✓ |
| 7 | T+5min + 220ms | Publisher's callback fired (if enabled) |
| 8 | T+5min + 250ms | User sees updated balance in UI |

**Total Delay**: ~150-250ms from completion to balance update

---

## Real-Time Verification

### Test Postback in Real-Time

**Endpoint**: `/api/offerwall/test-postback`

```bash
# Find a click that was made by user
GET /api/offerwall/test-postback?user_id=user-789

# Response simulates network converting the click in real-time
{
  success: true,
  message: "Test postback completed successfully!",
  conversion: {
    clickId: "abc-123-def",
    externalUserId: "user-789",
    offerName: "1700 Points Offer",
    pointsAwarded: 1350,
    payout: "13.50"
  }
}
```

---

## Key Points

✅ **Real-Time Processing**
- Postback fires immediately when user completes offer
- Database updated within milliseconds
- Publisher's balance reflects instantly

✅ **Offer ID Captured**
- Included in click tracking
- Passed through entire conversion flow
- Recorded in conversion table for auditing

✅ **Payout Calculation**
- For API offers (GemiAd): Cuts applied
- For manual offers: No cuts, full payout
- Publisher sees exact amount in pending balance

✅ **Points Awarded**
- Calculated based on publisher payout
- Updated in real-time
- User sees balance update within seconds

✅ **Audit Trail**
- Every step logged in database
- Transaction ID for tracking
- IP address and country recorded
- Status tracks: clicked → converted → pending → approved

---

## Database Schema

```
offerwallClick
├── id: 123
├── clickId: "abc-123-def" ← UNIQUE TRACKING ID
├── offerId: 15 ← OFFER ID CAPTURED
├── status: "converted"
├── pointsAwarded: 1350
└── convertedAt: 2024-01-15T10:30:45Z

conversion
├── id: 456
├── offerId: 15 ← OFFER ID STORED
├── clickId: "abc-123-def" ← LINKED
├── revenue: "15.00"
├── payout: "13.50"
└── status: "pending"

affiliate
├── id: "pub-001"
├── pendingBalance: 13.50 (updated in real-time)
├── totalEarnings: 13.50
└── totalConversions: 1
```

---

## Publisher Postback Macros Available

These are sent to publisher's postback URL in real-time:

```
{click_id}           → abc-123-def
{offer_id}           → 15
{offer_name}         → 1700 Points Offer
{payout}             → 13.50 (what publisher gets)
{revenue}            → 15.00 (gross amount)
{status}             → approved/pending
{aff_id}             → pub-001
{points_awarded}     → 1350
{currency}           → USD
{country}            → US
{ip}                 → 203.0.113.42
{external_user_id}   → user-789
{timestamp}          → 2024-01-15T10:30:45Z
```

