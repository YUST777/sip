import test from 'node:test'
import assert from 'node:assert/strict'
import { hashKey } from '../src/chain.js'
import { approved, newKey } from './signin.js'

test('the app makes a key the server accepts, and the browser gets its hash', async () => {
  const { key, id } = newKey()
  assert.match(key, /^sip_[\w-]{43}$/); assert.equal(Buffer.from(await hashKey(key)).toString('hex'), id)
})
test('waits for the approval, and stops when asked', async () => {
  let tries = 0; const later = async () => { if (++tries < 3) throw new Error('unknown key') }, never = async () => { throw new Error('unknown key') }
  assert.equal(await approved(later, () => true, { every: 1 }), true); assert.equal(tries, 3)
  assert.equal(await approved(later, () => false, { every: 1 }), false)
  await assert.rejects(approved(never, () => true, { every: 1, most: 20 }), /too long/)
})
