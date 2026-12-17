import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, toXlm, usageCost, usageReader } from './bill.js'
import { MODELS } from '../src/prices.js'

const sol = MODELS.find(m => m.name === 'gpt-6.2-sol')
const ask = (more = {}) => ({ model: 'gpt-6.2-sol', messages: [{ role: 'user', content: 'hi' }], ...more })
const status = (code, f) => assert.throws(f, e => e.status === code)

test('an answer costs what its tokens cost, and cached ones cost less', () => {
  const usage = { prompt_tokens: 1e6, completion_tokens: 1e6 }
  assert.ok(Math.abs(usageCost(sol, usage) - .18) < 1e-12)
  assert.ok(Math.abs(usageCost(sol, { ...usage, prompt_tokens_details: { cached_tokens: 1e6 } }) - (.03 * sol.cached + .15)) < 1e-12)
  assert.equal(toXlm(.1, .1), 10_000_000n)
  assert.equal(toXlm(1e-12, .1), 1n) // never free
})
test('a key can’t be asked for more than it has', () => {
  const xlm = .1
  for (const available of [130_000n, 200_000n, 10_000_000n]) {
    const p = plan(ask(), 100, available, xlm)
    assert.ok(p.most <= available + 1n, `${p.most} > ${available}`)
  }
  status(402, () => plan(ask(), 100, 0n, xlm))
  status(402, () => plan(ask(), 100, -5n, xlm))
  status(402, () => plan(ask(), 1e6, 1000n, xlm))
})
test('requests that could cost more than we think are stopped or cleaned', () => {
  const lots = 10n ** 10n
  assert.equal(plan(ask({ max_tokens: 50 }), 100, lots, .1).send.max_completion_tokens, 50)
  const { send } = plan(ask({ stream: true, n: 50, service_tier: 'priority', stream_options: { include_usage: false } }), 100, lots, .1)
  assert.deepEqual([send.n, send.service_tier, send.stream_options], [undefined, undefined, { include_usage: true }])
  status(404, () => plan(ask({ model: 'claude-opus-5-5' }), 100, lots, .1)) // our AI key can't use it
  status(404, () => plan(ask({ model: 'gpt-image-2' }), 100, lots, .1))
  status(400, () => plan(ask({ max_tokens: -1 }), 100, lots, .1))
  status(400, () => plan(ask({ max_tokens: '9' }), 100, lots, .1))
  status(400, () => plan(ask({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'https://x.test/a.png' } }] }] }), 100, lots, .1))
  status(404, () => plan(null, 100, lots, .1))
})
test('token counts are found even when the stream is cut in the middle', () => {
  const text = 'data: {"choices":[{"delta":{"content":"é"}}],"usage":null}\n\ndata: {"choices":[],"usage":{"prompt_tokens":14,"completion_tokens":17}}\n\ndata: [DONE]\n\n'
  const bytes = new TextEncoder().encode(text)
  for (const size of [1, 7, 1000]) {
    const r = usageReader()
    for (let i = 0; i < bytes.length; i += size) r.push(bytes.slice(i, i + size))
    assert.deepEqual(r.usage, { prompt_tokens: 14, completion_tokens: 17 })
  }
})
