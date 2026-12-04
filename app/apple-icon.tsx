import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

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
          background: '#06b6d4',
          borderRadius: 40,
        }}
      >
        <svg width="116" height="116" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g transform="translate(12 12)">
            <rect x="0" y="14" width="4.5" height="10" rx="1.6" fill="#ffffff" opacity="0.55" />
            <rect x="7.6" y="9" width="4.5" height="15" rx="1.6" fill="#ffffff" opacity="0.8" />
            <rect x="15.2" y="3.5" width="4.5" height="20.5" rx="1.6" fill="#ffffff" />
            <path d="M1.5 12L9 7.5L15 10L23 1.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M17.5 1H23.5V7" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
    ),
    { ...size },
  )
}
