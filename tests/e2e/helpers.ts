import type { APIRequestContext } from '@playwright/test'

const octet = () => Math.floor(Math.random() * 250) + 1

/**
 * Jury sign-in for a test. Each call comes "from" its own address: the login limit
 * (10 tries per 15 minutes per address) protects people, and a whole test suite would hit it.
 */
export function juryLogin(request: APIRequestContext) {
  return request.post('/api/admin/login', {
    data: { password: 'e2e-demo-pass' },
    headers: { 'x-forwarded-for': `10.${octet()}.${octet()}.${octet()}` },
  })
}
