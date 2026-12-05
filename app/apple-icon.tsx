import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** The OfferZoro mark: growth bars and a gold reward sparkle on the brand gradient. */
export default function AppleIcon() {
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
          borderRadius: 40,
        }}
      >
        <svg width="108" height="108" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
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
