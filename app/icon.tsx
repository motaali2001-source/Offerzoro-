import { ImageResponse } from 'next/og'

// Google SERP requires a favicon at least 48x48px (multiple of 48 recommended).
export const size = { width: 96, height: 96 }
export const contentType = 'image/png'

/** The OfferZoro mark: the symbol in white on the violet brand tile. */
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
          background: '#5B3DF5',
          borderRadius: 28,
        }}
      >
        <svg width="60" height="60" viewBox="-1.564 -0.6 34.964 30.7" xmlns="http://www.w3.org/2000/svg">
          <path d="M0.639 21.5C1.121 19.567 3.079 18 5.012 18C6.945 18 8.121 19.567 7.639 21.5L6.517 26C6.036 27.933 4.078 29.5 2.145 29.5C0.212 29.5 -0.964 27.933 -0.483 26ZM11.011 16C11.493 14.067 13.45 12.5 15.383 12.5C17.316 12.5 18.493 14.067 18.011 16L15.517 26C15.036 27.933 13.078 29.5 11.145 29.5C9.212 29.5 8.036 27.933 8.517 26ZM21.257 11C21.739 9.067 23.697 7.5 25.63 7.5C27.563 7.5 28.739 9.067 28.257 11L24.517 26C24.036 27.933 22.078 29.5 20.145 29.5C18.212 29.5 17.036 27.933 17.517 26Z" fill="#ffffff" />
          <path d="M29.2 0 29.942 2.858 32.8 3.6 29.942 4.342 29.2 7.2 28.458 4.342 25.6 3.6 28.458 2.858Z" fill="#ffffff" />
        </svg>
      </div>
    ),
    { ...size },
  )
}
