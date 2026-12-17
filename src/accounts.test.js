import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanNames, googleUser, makeSession, readSession, seal, unseal } from '../functions/api/[[path]].js'

const b64 = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
test('only a fresh Google token made for us is accepted', async () => {
  const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
  const pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify']), keys = [{ ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'k' }]
  const token = async (change = {}, head = { alg: 'RS256', kid: 'k' }) => { const t = b64(head) + '.' + b64({ iss: 'https://accounts.google.com', aud: 'us', sub: '123', exp: Date.now() / 1000 + 60, given_name: 'Zoë', ...change }); return t + '.' + Buffer.from(await crypto.subtle.sign(rsa, pair.privateKey, Buffer.from(t))).toString('base64url') }
  const good = await token()
  assert.equal((await googleUser(good, 'us', keys)).given_name, 'Zoë')
  for (const bad of [await token({ aud: 'them' }), await token({ iss: 'evil.com' }), await token({ exp: 1 }), await token({}, { alg: 'none', kid: 'k' }), await token({}, { alg: 'RS256', kid: 'x' }), good.slice(0, -6) + 'AAAAAA', 'junk', '']) assert.equal(await googleUser(bad, 'us', keys), null)
  const [h, , s] = good.split('.'); assert.equal(await googleUser([h, b64({ iss: 'https://accounts.google.com', aud: 'us', sub: '999', exp: 9e9 }), s].join('.'), 'us', keys), null)
  assert.equal(await googleUser(await token({ aud: '' }), '', keys), null)
})
test('a session can’t be changed or used after it ends', async () => {
  const s = await makeSession('123', 'secret')
  assert.equal(await readSession(s, 'secret'), '123'); assert.equal(await readSession(s, 'other'), null); assert.equal(await readSession(s.replace('123', '124'), 'secret'), null)
  assert.equal(await readSession(await makeSession('123', 'secret', Date.now() - 1), 'secret'), null); assert.equal(await readSession(undefined, 'secret'), null)
})
test('only known key names are saved', () => { assert.deepEqual(cleanNames({ bad: 'x', ['a'.repeat(64)]: 'y'.repeat(50) }), { ['a'.repeat(64)]: 'y'.repeat(24) }); assert.deepEqual(cleanNames(null), {}) })
test('a wallet secret opens only for its own account', async () => {
  const sealed = await seal('SABC', '1', 'secret'); assert.ok(!sealed.includes('SABC'))
  assert.equal(await unseal(sealed, '1', 'secret'), 'SABC'); await assert.rejects(unseal(sealed, '2', 'secret')); await assert.rejects(unseal(sealed, '1', 'other'))
})
