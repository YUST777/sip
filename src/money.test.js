import test from 'node:test'
import assert from 'node:assert/strict'
import { tidy, parse, format } from './money.js'

test('typing is cleaned up', () => {
  for (const [typed, want] of [['50', '50'], ['1,5', '1.5'], ['$1a2', '12'], ['.5', '0.5'], ['007', '7'], ['0.05', '0.05'], ['1.2.3', '1.23'], ['-5', '5'], ['1e9', '19'], ['0.123456789', '0.1234567'], ['', ''], ['12.', '12.']])
    assert.equal(tidy(typed), want, typed)
})
test('amounts are exact', () => {
  for (const [text, want] of [['50', 500000000n], ['0.1', 1000000n], ['12.', 120000000n], ['0.0000001', 1n], ['999999999.9999999', 9999999999999999n], ['0', null], ['0.0', null], ['', null], ['.', null], ['-5', null], ['1e5', null]])
    assert.equal(parse(text), want, text)
})
test('amounts are shown without rounding up', () => {
  assert.equal(format(125000000n), '12.5')
  assert.equal(format(99999999999n, 2), '9,999.99')
  assert.equal(format(500000000n), '50')
  assert.equal(format(1n), '0.0000001')
})
