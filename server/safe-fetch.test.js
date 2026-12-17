import test from 'node:test'
import assert from 'node:assert/strict'
import { checkUrl, isPublic, safeFetch } from './safe-fetch.js'

test('agents can’t reach private addresses', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '169.254.169.254', '172.20.0.1', '100.64.0.1', '0.0.0.0', '255.255.255.255', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '2002:7f00:1::', '64:ff9b::7f00:1']) assert.equal(isPublic(ip), false, ip)
  for (const ip of ['1.1.1.1', '8.8.8.8', '2606:4700:4700::1111']) assert.equal(isPublic(ip), true, ip)
  for (const url of ['http://example.com', 'https://127.0.0.1/', 'https://[::1]/', 'https://2130706433/', 'https://0x7f.1/', 'https://me:pw@example.com', 'file:///etc/passwd', 'nope', undefined]) assert.equal(checkUrl(url, 'http://127.0.0.1:4182'), null, url)
  assert.ok(checkUrl('https://example.com/a?b=1'))
  assert.ok(checkUrl('http://127.0.0.1:4182/weather', 'http://127.0.0.1:4182'))
  assert.equal(checkUrl('http://127.0.0.1:4181/', 'http://127.0.0.1:4182'), null)
  await assert.rejects(safeFetch(new URL('https://localhost/'), {}), e => /private/.test(e.cause?.message)) // a name that points inside
})
