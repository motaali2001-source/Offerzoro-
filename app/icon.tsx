import { ImageResponse } from 'next/og'

// Google SERP requires a favicon at least 48x48px (multiple of 48 recommended).
export const size = { width: 96, height: 96 }
export const contentType = 'image/png'

/** The OfferZoro mark: growth bars and a gold reward sparkle on the brand gradient. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundImage: 'linear-gradient(135deg, #7C5CFF 0%, #C43DFF 55%, #FF4D9D 100%)',
          borderRadius: 28,
        }}
      >
        <svg width="58" height="58" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="2.6" y="14.6" width="4.8" height="6.6" rx="2.4" fill="#ffffff" opacity="0.72" />
          <rect x="9.1" y="11.4" width="4.8" height="9.8" rx="2.4" fill="#ffffff" opacity="0.88" />
          <rect x="15.6" y="9.6" width="4.8" height="11.6" rx="2.4" fill="#ffffff" />
          <path
            d="M18 0.6C18.26 2.96 20.04 4.74 22.4 5C20.04 5.26 18.26 7.04 18 9.4C17.74 7.04 15.96 5.26 13.6 5C15.96 4.74 17.74 2.96 18 0.6Z"
            fill="#FFD84D"
            stroke="#FFF6CC"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { ...size },
  )
}
