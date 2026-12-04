'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Copy, Code, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'

interface OfferwallIframeEmbedProps {
  apiKey: string
}

export function OfferwallIframeEmbed({ apiKey }: OfferwallIframeEmbedProps) {
  const [copied, setCopied] = useState(false)

  // The offerwall renders at /offerwall/{apiKey}/{userId}. The publisher must
  // substitute their own logged-in user's unique ID for YOUR_USER_ID so
  // rewards are attributed to the right person.
  const iframeUrl = `/offerwall/${apiKey}/YOUR_USER_ID`

  const iframeCode = `<!-- OfferZoro Offerwall Iframe Embed -->
<iframe
  src="${typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com'}${iframeUrl}"
  width="100%"
  height="600"
  frameborder="0"
  allow="accelerometer; ambient-light-sensor; camera; geolocation; gyroscope; payment; usb"
  style="border-radius: 12px; box-shadow: 0 10px 40px rgba(0,0,0,0.1);"
  title="OfferZoro Offerwall"
></iframe>

<!-- Listen for offer click events and redirect -->
<script>
  window.addEventListener('message', function(event) {
    if (event.data.type === 'offerwall:offer_clicked') {
      console.log('Offer clicked:', event.data.offer);
      console.log('Redirect URL:', event.data.redirectUrl);
      // Redirect to the offer URL
      if (event.data.redirectUrl) {
        window.location.href = event.data.redirectUrl;
      }
    } else if (event.data.type === 'offerwall:error') {
      console.error('Offerwall error:', event.data.message);
    }
  });
</script>`

  const handleCopy = () => {
    navigator.clipboard.writeText(iframeCode)
    setCopied(true)
    toast.success('Embed code copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card className="border-0 shadow-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Code className="h-5 w-5" />
          Iframe Embed Code
        </CardTitle>
        <p className="text-sm text-muted-foreground mt-2">
          Embed this offerwall on any website using an iframe. The offerwall will communicate offer events via postMessage.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Iframe URL Display */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Iframe URL</label>
          <div className="flex gap-2">
            <Input
              value={iframeUrl}
              readOnly
              className="font-mono text-xs"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(iframeUrl)
                toast.success('URL copied!')
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Embed Code Display */}
        <div className="space-y-2">
          <label className="text-sm font-medium">HTML Embed Code</label>
          <div className="bg-muted rounded-lg p-4 overflow-x-auto">
            <pre className="text-xs font-mono whitespace-pre-wrap break-words text-muted-foreground">
              {iframeCode}
            </pre>
          </div>
        </div>

        {/* Copy Button */}
        <Button onClick={handleCopy} className="w-full gap-2">
          <Copy className="h-4 w-4" />
          {copied ? 'Copied!' : 'Copy Embed Code'}
        </Button>

        {/* Documentation */}
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4 space-y-3">
          <div>
            <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
              How It Works
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-200 mb-2">
              The offerwall automatically handles redirects. When a user clicks an offer:
            </p>
            <ol className="text-xs text-blue-800 dark:text-blue-200 space-y-1 ml-4 list-decimal">
              <li>The click is tracked on the backend</li>
              <li>A redirect URL is generated and sent to the iframe</li>
              <li>The iframe automatically redirects the user to the offer</li>
              <li>Optionally, messages are sent to your parent page for tracking</li>
            </ol>
          </div>
          <div className="pt-2 border-t border-blue-200 dark:border-blue-800">
            <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
              Event Messages (Optional)
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-200">
              Listen for these events on your parent page:
            </p>
            <ul className="text-xs text-blue-800 dark:text-blue-200 space-y-1 ml-4 list-disc mt-1">
              <li><code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">offerwall:offer_clicked</code> - User started an offer (includes redirectUrl)</li>
              <li><code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">offerwall:error</code> - An error occurred</li>
            </ul>
          </div>
        </div>

        {/* Test Button */}
        <Button variant="outline" className="w-full gap-2" asChild>
          <a href={iframeUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            Preview in New Tab
          </a>
        </Button>
      </CardContent>
    </Card>
  )
}
