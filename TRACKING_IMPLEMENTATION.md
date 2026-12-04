# OfferZoro Tracking Implementation Guide

## Overview
Your affiliate tracking system matches the OfferZoro standard and captures all tracking parameters including affiliate ID, sub parameters, user data, and IP/geo information.

## How Tracking Works End-to-End

### 1. Offerwall URL Pattern
**Format:** `https://yoursite.com/offerwall/[apiKey]/[userId]?subid=value&country=US`

**Example:**
```
https://yoursite.com/offerwall/aff_ai6YdFDhuvGtGkpYvWKqvkMo_L33M7Dtf/demo_user?subid=campaign123
```

**Components:**
- `apiKey` - Publisher/Affiliate API key (uniquely identifies publisher)
- `userId` - End-user/player ID (from your website)
- `subid` (optional) - Campaign tracking ID
- `country` (optional) - Geo filter (auto-detected via Vercel geo headers)

### 2. Click Tracking Flow
When a user clicks an offer:

1. **Client:** Click event on offer card
2. **API Call:** `POST /api/offerwall/click` with:
   ```json
   {
     "api_key": "aff_ai6YdFDhuvGtGkpYvWKqvkMo_L33M7Dtf",
     "user_id": "demo_user",
     "offer_id": 42,
     "sub_id": "campaign123",
     "device": "mobile",
     "browser": "chrome",
     "os": "ios",
     "referrer": "google.com"
   }
   ```
3. **Server:**
   - Validates API key
   - Generates unique `clickId`
   - Records click in `offerwallClick` table with:
     - subId1, subId2, subId3, subId4, subId5
     - userAgent, device, browser, OS, referrer
     - IP address (extracted from request)
     - Geo country (via Vercel headers)
   - Returns `redirectUrl` to offer target
4. **Iframe Support:** Sends postMessage to parent window:
   ```javascript
   {
     type: 'offerwall:offer_clicked',
     offer: { id, name, points, payout },
     clickId: '...',
     redirectUrl: '...'
   }
   ```

### 3. Conversion Tracking (Postback)

**Network Postback** (`/api/networks/[slug]/postback`):
When a user completes an offer, the ad network (AdBreak) sends a postback:

```
https://yoursite.com/api/networks/adbreak/postback?
  click_id=ow_abc123&
  sub1=campaign123&
  sub2=source_email&
  user_id=external_user_123&
  offer_name=My%20App&
  payout=5.50&
  txid=txn_456&
  status=approved
```

**Parameters Captured:**
- `click_id` - Links to original click
- `sub1` - Publisher sub parameter (matches click)
- `sub2` - Additional tracking parameter
- `sub3`, `sub4`, `sub5` - Extra tracking params
- `user_id` - External user ID
- `offer_name` - Offer name
- `payout` - Gross revenue from network
- `txid` - Transaction ID (prevents duplicates)

**Conversion Record Created:**
All parameters stored in `conversion` table with status='pending' for admin approval.

### 4. Global Postback Handler
**Global postback endpoint:** `/api/postback?click_id=...&sub1=...`

Handles postbacks from ANY network using standard macro system.

**Supported Macro Aliases:**
```
Click ID: click_id, clickid, aff_click_id, s1
Sub1: sub1, SUB1, ref_id
Sub2: sub2, SUB2, s2
Sub3: sub3, SUB3, s3
Sub4: sub4, SUB4, s4
Sub5: sub5, SUB5, s5
User ID: user_id, external_user_id, YOUR_USER_ID
Payout: payout, amount, revenue
Transaction ID: txid, TXID, txn_id, transaction_id
Offer ID: offer_id, OFFER_ID
Offer Name: offer_name, CAMPAIGN_NAME
```

### 5. Data Flow Summary

```
User Clicks Offer
    ↓
Click Recorded with all tracking data
    ↓
User completes offer on external site
    ↓
Ad Network sends postback with results
    ↓
Conversion recorded (PENDING)
    ↓
Admin approves conversion
    ↓
Funds released to Publisher
    ↓
Publisher receives payout
```

## Tracking Parameters Captured

### At Click Time
- Affiliate ID (from API key)
- End-user ID
- Sub parameters (sub1-5)
- Device info (device, browser, OS)
- Network data (IP, country, user agent)
- Offer details (offer ID, name, payout)

### At Conversion Time
- All original click data (preserved)
- External user ID (from network)
- Transaction ID (prevents duplicates)
- Payout amounts (gross and net)
- Conversion status (approved/pending/rejected)
- Raw postback query string (for debugging)

## Publisher Integration Example

### Embed Offerwall on Website
```html
<iframe 
  src="https://yoursite.com/offerwall/YOUR_API_KEY/USER_ID?subid=campaign123"
  style="width: 100%; height: 600px; border: none;"
></iframe>

<script>
  // Listen for offer clicks
  window.addEventListener('message', (event) => {
    if (event.data.type === 'offerwall:offer_clicked') {
      console.log('Offer clicked:', event.data.offer);
      console.log('Click ID:', event.data.clickId);
      // Handle click tracking in your system
    }
  });
</script>
```

### Direct Link
```
https://yoursite.com/offerwall/YOUR_API_KEY/USER_ID?subid=campaign_id&country=US
```

## Admin Postback Configuration

When setting up a network/advertiser in your admin panel, use macros:

**Example AdBreak Postback URL:**
```
https://yoursite.com/api/networks/adbreak/postback?
  click_id={click_id}&
  sub1={sub1}&
  sub2={sub2}&
  user_id={user_id}&
  offer_name={offer_name}&
  payout={payout}&
  txid={txid}
```

All `{macro}` placeholders are replaced by the ad network with actual values.

## Debugging

### Check Click Record
1. Go to Admin → Tracking → Clicks
2. Filter by clickId
3. Verify all sub parameters are captured

### Check Conversion Record  
1. Go to Admin → Tracking → Conversions
2. Filter by clickId
3. Verify sub1, sub2, externalUserId are populated
4. Check `rawPostback` field to see exact query string from network

### Test Postback
Use the "Test Postback" button to simulate a conversion:
```
curl "https://yoursite.com/api/postback?click_id=ow_test&sub1=test_sub1&sub2=test_sub2&payout=5.00"
```

## Supported Networks

- AdBreak (primary)
- Vortexwall
- Any network using standard postback macros

Add new networks in Admin → Settings → Networks with custom postback URL templates.

---

**Last Updated:** 2024
**Status:** Production Ready ✓
