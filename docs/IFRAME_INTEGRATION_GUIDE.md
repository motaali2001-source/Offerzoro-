# Offerwall Iframe Integration Guide

## Overview

The OfferZoro Offerwall can be embedded on any website using an iframe. The system automatically handles offer redirects with built-in fallback mechanisms to ensure users are always directed to offers correctly.

## Quick Setup

### 1. Basic Iframe Embed

```html
<iframe
  src="https://offerzoro.com/offerwall/YOUR_API_KEY"
  width="100%"
  height="600"
  frameborder="0"
  allow="accelerometer; ambient-light-sensor; camera; geolocation; gyroscope; payment; usb"
  style="border-radius: 12px; box-shadow: 0 10px 40px rgba(0,0,0,0.1);"
  title="OfferZoro Offerwall"
></iframe>
```

Replace `YOUR_API_KEY` with your actual API key.

### 2. How Redirects Work

When a user clicks an offer in the iframe:

1. **Click Tracking** - The click is tracked and recorded with a unique click ID
2. **Redirect URL Generation** - A redirect URL is generated based on the offer source
3. **Automatic Redirect** - The iframe automatically redirects the user (500ms timeout ensures it happens)
4. **Optional Parent Notification** - A message is sent to the parent page (if listening)

## Advanced: Parent Page Listener (Optional)

You can optionally listen for events on your parent page:

```html
<script>
  window.addEventListener('message', function(event) {
    // Verify origin for security (optional but recommended)
    if (event.origin !== 'https://offerzoro.com') return;
    
    if (event.data.type === 'offerwall:offer_clicked') {
      // User clicked an offer
      const offer = event.data.offer;
      const redirectUrl = event.data.redirectUrl;
      const clickId = event.data.clickId;
      
      console.log('Offer:', offer.name, 'Points:', offer.points);
      console.log('Click ID:', clickId);
      
      // The iframe will handle the redirect automatically
      // But you can also track this event in your analytics
    } 
    else if (event.data.type === 'offerwall:error') {
      console.error('Offerwall error:', event.data.message);
    }
  });
</script>
```

## Event Types

### offerwall:offer_clicked
Sent when a user clicks "Start Offer"

```javascript
{
  type: 'offerwall:offer_clicked',
  offer: {
    id: 123,
    name: 'Stake.com',
    points: 21560,
    payout: '$15.00'
  },
  clickId: 'clk_abc123def456',
  redirectUrl: 'https://offer-network.com/click?...'
}
```

### offerwall:error
Sent when an error occurs

```javascript
{
  type: 'offerwall:error',
  message: 'Failed to track offer click'
}
```

## Troubleshooting

### Redirect Not Working?

**1. Check browser console for errors**
- Open DevTools (F12)
- Check Console tab for any error messages
- Check Network tab to ensure API calls succeed

**2. Verify iframe src URL**
- Ensure your API key is correct
- Check that the URL is: `https://offerzoro.com/offerwall/YOUR_API_KEY`

**3. Test with direct URL**
- Open the iframe URL directly in a new tab
- Click an offer - it should redirect immediately
- If it works directly but not in iframe, it's likely a permission issue

**4. Security Policy Issues**
- Ensure iframe is allowed by parent page's CSP (Content Security Policy)
- Check browser permissions for popups/redirects

### Common Issues

| Issue | Solution |
|-------|----------|
| Blank iframe | Check API key is correct, verify network connectivity |
| Clicks not tracked | Check that API key has permissions, ensure backend is running |
| Redirects not working | System uses auto-redirect with 500ms timeout. If still not working, check network in DevTools |
| postMessage events not received | Verify parent page has event listener, check browser console for errors |

## Integration with Rubcashly

For Rubcashly or similar integrations:

1. **Get your OfferZoro Offerwall URL**: Contact your OfferZoro account manager or dashboard
2. **Configure in Rubcashly**: 
   - Go to Rubcashly dashboard
   - Add custom offerwall
   - Paste the OfferZoro iframe embed code
   - Save and test

3. **Test the redirect**:
   - Click an offer in the Rubcashly widget
   - You should be redirected to the offer page within ~500ms
   - If not, check browser console (F12) for errors

## API Endpoint Reference

### GET /offerwall/{apiKey}
Returns the offerwall interface

### GET /offerwall/{apiKey}/{offerwallId}
Returns offers for a specific offerwall

### POST /api/offerwall/click
Tracks a click and returns redirect URL

Request:
```json
{
  "api_key": "your-api-key",
  "user_id": "user123",
  "offer_id": 456,
  "sub_id": "campaign1"
}
```

Response:
```json
{
  "success": true,
  "clickId": "clk_abc123",
  "redirectUrl": "https://offer-network.com/click?..."
}
```

## Support

If redirects are still not working:
1. Check the troubleshooting section above
2. Verify your API key and permissions
3. Contact support@offerzoro.com with:
   - Your API key
   - Which integration (Rubcashly, etc.)
   - Screenshot of the issue
   - Browser console errors
