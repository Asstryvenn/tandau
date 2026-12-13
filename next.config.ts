import type { NextConfig } from 'next'
import { securityHeaders } from './src/lib/security/headers'

const nextConfig: NextConfig = {
  // Static shell + streamed dynamic parts (fast first paint on slow networks).
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy on every response: see src/lib/security/headers.ts.
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders({ dev: process.env.NODE_ENV === 'development' }) }]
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
