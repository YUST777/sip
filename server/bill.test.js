import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, toXlm, usageCost, usageReader } from './bill.js'
import { OFFERED } from '../src/prices.js'

const big = OFFERED.find(m => m.name === 'gpt-oss-120b')
const ask = (more = {}) => ({ model: 'gpt-oss-120b', messages: [{ role: 'user', content: 'hi' }], ...more })
const status = (code, f) => assert.throws(f, e => e.status === code)

test('an answer costs what its tokens cost, and cached ones cost less', () => {
  const usage = { prompt_tokens: 1e6, completion_tokens: 1e6 }
  assert.ok(Math.abs(usageCost(big, usage) - 1.1) < 1e-12)
  assert.ok(Math.abs(usageCost({ ...big, cached: .5 }, { ...usage, prompt_tokens_details: { cached_tokens: 1e6 } }) - (.35 * .5 + .75)) < 1e-12)
  assert.equal(toXlm(.1, .1), 10_000_000)
  assert.equal(toXlm(1e-12, .1), 1) // never free
})
test('a key can’t be asked for more than it has', () => {
  const xlm = .1
  for (const available of [130_000, 200_000, 10_000_000]) {
    const p = plan(ask(), 100, available, xlm)
    assert.ok(p.most <= available + 1, `${p.most} > ${available}`)
  }
  status(402, () => plan(ask(), 100, 0, xlm))
  status(402, () => plan(ask(), 100, -5, xlm))
  status(402, () => plan(ask(), 1e6, 1000, xlm))
})
test('requests that could cost more than we think are stopped or cleaned', () => {
  const lots = 1e10
  assert.equal(plan(ask({ max_tokens: 50 }), 100, lots, .1).send.max_completion_tokens, 50)
  const { send } = plan(ask({ stream: true, n: 50, service_tier: 'priority', stream_options: { include_usage: false } }), 100, lots, .1)
  assert.deepEqual([send.n, send.service_tier, send.stream_options], [undefined, undefined, { include_usage: true }])
  status(404, () => plan(ask({ model: 'claude-opus-5-5' }), 100, lots, .1)) // we don't have it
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
    assert.deepEqual([r.usage, r.letters], [{ prompt_tokens: 14, completion_tokens: 17 }, 1])
  }
})
