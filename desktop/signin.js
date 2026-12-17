// Signing in with the browser, because Google doesn't allow its sign-in inside apps.
// The app makes the key and keeps it. The browser only gets its hash, and the person's wallet allows that hash to spend.
import { createHash, randomBytes } from 'node:crypto'

export function newKey() {
  const key = 'sip_' + randomBytes(32).toString('base64url')
  return { key, id: createHash('sha256').update(key).digest('hex') }
}

/** Asks `works()` until the key works. False when `wanted()` says the person gave up. */
export async function approved(works, wanted, { every = 2000, most = 600_000 } = {}) {
  for (const end = Date.now() + most; Date.now() < end;) {
    await new Promise(r => setTimeout(r, every))
    if (!wanted()) return false
    if (await works().then(() => true, () => false)) return wanted()
  }
  throw new Error('That took too long. Please try again.')
}
