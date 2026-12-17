import test from 'node:test'
import assert from 'node:assert/strict'
import { again } from './chain.js'

test('a busy network is asked again, but not forever', async () => {
  let n = 0
  assert.equal(await again(async () => { if (++n < 3) throw new Error('busy'); return 'ok' }, [0, 0, 0]), 'ok'); assert.equal(n, 3)
  n = 0; await assert.rejects(again(async () => { n++; throw new Error('busy') }, [0, 0]), /busy/); assert.equal(n, 3)
})
