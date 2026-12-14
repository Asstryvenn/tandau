import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, securityHeaders } from '@/lib/security/headers'

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `))

describe('security headers', () => {
  it('production CSP: no eval, no framing, no plugins, map tiles allowed as images only', () => {
    const csp = contentSecurityPolicy()
    expect(csp).not.toContain('unsafe-eval')
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'")
    expect(directive(csp, 'object-src')).toBe("object-src 'none'")
    expect(directive(csp, 'base-uri')).toBe("base-uri 'none'")
    expect(directive(csp, 'img-src')).toContain('https://tile.openstreetmap.org')
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self'")
    // Inline <style> elements stay blocked; only style attributes are allowed.
    expect(directive(csp, 'style-src')).toBe("style-src 'self'")
  })

  it('next dev gets eval for React tooling', () => {
    expect(directive(contentSecurityPolicy({ dev: true }), 'script-src')).toContain("'unsafe-eval'")
  })

  it('Vercel previews allow the Vercel Toolbar (comments); production does not', () => {
    const preview = contentSecurityPolicy({ preview: true })
    expect(directive(preview, 'script-src')).toContain('https://vercel.live')
    expect(directive(preview, 'frame-src')).toBe('frame-src https://vercel.live')
    expect(directive(preview, 'connect-src')).toContain('wss://ws-us3.pusher.com')
    expect(directive(preview, 'frame-ancestors')).toBe("frame-ancestors 'none'")
    const prod = contentSecurityPolicy()
    expect(prod).not.toContain('vercel.live')
    expect(prod).not.toContain('pusher.com')
    expect(directive(prod, 'frame-src')).toBe("frame-src 'none'")
  })

  it('geolocation, camera and microphone are off; HSTS and nosniff are set', () => {
    const h = Object.fromEntries(securityHeaders().map((x) => [x.key, x.value]))
    for (const feature of ['geolocation=()', 'camera=()', 'microphone=()']) expect(h['Permissions-Policy']).toContain(feature)
    expect(h['Strict-Transport-Security']).toMatch(/^max-age=\d{8,}/)
    expect(h['X-Content-Type-Options']).toBe('nosniff')
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
  })
})
