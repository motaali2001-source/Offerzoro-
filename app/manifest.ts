import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'OfferZoro — Offerwall Marketplace for Advertisers & Publishers',
    short_name: 'OfferZoro',
    description:
      'A rewarded offerwall marketplace connecting advertisers and publishers. Browse thousands of CPA, CPI, CPL & CPS offers, monetize traffic, and earn on every conversion.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0a0a',
    theme_color: '#06b6d4',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/icon',
        sizes: '96x96',
        type: 'image/png',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  }
}
