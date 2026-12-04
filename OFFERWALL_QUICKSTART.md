# Offerwall Quick Start Guide

Get your offerwall running in 5 minutes.

## Step 1: Create an Offerwall (2 min)

1. Go to `/publisher/offerwall/new`
2. Fill in:
   - **Name:** "My Game Rewards"
   - **Currency:** "Gems" 
   - **Points/Dollar:** `100`
   - **Color:** Pick your brand color
3. Click "Create"
4. **Save your API Key:** `aff_xxxxxxxxxxxxx`

## Step 2: Embed in Your Website (2 min)

**HTML Iframe:**
```html
<iframe
  src="https://offerzoro.com/offerwall/aff_xxxxxxxxxxxxx/user_123?subid=myCampaign"
  width="100%"
  height="600"
  style="border: none; border-radius: 8px;"
></iframe>
```

Replace:
- `aff_xxxxxxxxxxxxx` with your API key from Step 1
- `user_123` with the player's ID in your game

**That's it!** Users can now see and complete offers.

## Step 3: Handle Conversions (1 min)

When users complete offers, you need to give them the reward points.

**Add this postback handler to your server:**

Create `/app/api/offerwall/postback/route.ts`:

```typescript
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  
  // Verify it's really from us
  const token = searchParams.get('token')
  if (token !== process.env.OFFERWALL_POSTBACK_TOKEN) {
    return new Response('Unauthorized', { status: 401 })
  }
  
  // Get conversion details
  const userId = searchParams.get('user_id')
  const clickId = searchParams.get('click_id')
  const status = searchParams.get('status') // 'approved' or 'rejected'
  const payout = parseFloat(searchParams.get('payout') || '0')
  
  // Award points if approved
  if (status === 'approved') {
    const pointsEarned = Math.round(payout * 100) // 100 points per $1
    await db.update(user).set({
      gems: sql`${user.gems} + ${pointsEarned}`
    }).where(eq(user.id, userId))
  }
  
  return new Response('OK', { status: 200 })
}
```

## Step 4: Configure Postback (Optional but Recommended)

1. Go to `/publisher/offerwall/[ID]` → Settings
2. Postback URL: `https://yoursite.com/api/offerwall/postback`
3. Copy the token shown there
4. Add to your `.env`: `OFFERWALL_POSTBACK_TOKEN=xxxxx`
5. Save

Now conversions will automatically send rewards to players!

## Testing

### Test 1: See Offers
Open: `https://offerzoro.com/offerwall/YOUR_API_KEY/testuser123`

Should show offers for your region.

### Test 2: Test Postback
Go to `/publisher/offerwall/[ID]` → "Test Postback"

Should show successful transmission to your server.

### Test 3: Real Flow
1. Complete an offer in the offerwall
2. Check your postback received it
3. Verify user's points updated

## Common Issues

| Issue | Solution |
|-------|----------|
| No offers showing | Verify API key, check country geo-targeting |
| Postback not received | Check URL is publicly accessible, token matches |
| Points not updating | Verify postback handler, check status is 'approved' |
| Wrong reward amount | Verify `pointsPerDollar` setting matches calculation |

## What's Next

- Customize color and theme
- Add custom tracking parameters (`sub1`, `sub2`, etc.)
- Monitor analytics in dashboard
- Set up network integrations for more offers
- Configure payout schedule

See [OFFERWALL_SETUP.md](./OFFERWALL_SETUP.md) for detailed docs.
