/** @type {import('next').NextConfig} */

// Basic browser protections for every page. The offerwall is left out of the
// framing rule because publishers embed it in their own sites and apps.
const common = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
]
const noFraming = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
]

const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: common },
      // Everything except the embeddable offerwall pages.
      { source: "/((?!offerwall/).*)", headers: noFraming },
    ]
  },
}

export default nextConfig
