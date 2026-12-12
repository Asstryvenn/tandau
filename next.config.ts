import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Static shell + streamed dynamic parts (fast first paint on slow networks).
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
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
