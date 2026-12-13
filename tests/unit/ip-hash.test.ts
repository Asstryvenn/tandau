import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { hashIp } from '@/server/crypto'

const salt = process.env.IP_HASH_SALT

describe('hashIp', () => {
  afterEach(() => {
    process.env.IP_HASH_SALT = salt
  })

  it('without IP_HASH_SALT the hash is still keyed: an IPv4 address cannot be found by trying them all', () => {
    delete process.env.IP_HASH_SALT
    const ip = '203.0.113.7'
    const unkeyed = [ip, `:${ip}`].map((v) => createHash('sha256').update(v).digest('hex').slice(0, 32))
    expect(unkeyed).not.toContain(hashIp(ip))
    expect(hashIp(ip)).toMatch(/^[0-9a-f]{32}$/)
  })

  it('same address, same key: same hash; another salt: another hash', () => {
    process.env.IP_HASH_SALT = 'one'
    const a = hashIp('198.51.100.1')
    expect(hashIp('198.51.100.1')).toBe(a)
    process.env.IP_HASH_SALT = 'two'
    expect(hashIp('198.51.100.1')).not.toBe(a)
  })
})
