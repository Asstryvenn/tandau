/**
 * Prints the scrypt hash for ADMIN_PASSWORD_HASH. The password itself is never stored.
 *   npm run hash-password -- "your long password"
 */
import { hashPassword } from '../src/lib/password'

const password = process.argv[2]
if (!password || password.length < 12) {
  console.error('Usage: npm run hash-password -- "<password, at least 12 characters>"')
  process.exit(1)
}
hashPassword(password).then((hash) => console.log(hash))
