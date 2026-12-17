import test from 'node:test'
import assert from 'node:assert/strict'
import { OFFERED, both, cost, tokensFor, short, price } from './prices.js'

test('cost and tokens agree with each other', () => {
  const big = OFFERED[0]
  assert.ok(Math.abs(cost(big, 11000, 1480) - .00496) < 1e-9)
  for (const m of OFFERED) { const n = tokensFor(5, m); assert.ok(Math.abs(cost(m, n * .8, n * .2) - 5) < 1e-9, m.name) }
})
test('numbers read well', () => {
  assert.deepEqual([both(.006, .2), both(.0001, .2), both(0, .2), both(20, .2, 2), both(.006, null)], ['0.0012 USDC (0.0060 XLM)', '<0.0001 USDC (0.0001 XLM)', '0.0000 USDC (0.0000 XLM)', '4.00 USDC (20.00 XLM)', '0.0060 XLM'])
  assert.deepEqual([92592592, 1.5e9, 4.2e6, 900].map(short), ['93M', '1.5B', '4.2M', '900'])
  assert.deepEqual([.03, .015, .6, 2, .421687].map(price), ['$0.03', '$0.015', '$0.60', '$2.00', '$0.422'])
})
