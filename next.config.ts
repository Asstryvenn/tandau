import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Static shell + streamed dynamic parts (fast first paint on slow networks).
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'geolocation=(), camera=(), microphone=()' },
      ],
    }]
  },
  // Lost network: navigations wait and retry instead of failing; useOffline() tells the UI.
  experimental: { useOffline: true },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
