import test from 'node:test'
import assert from 'node:assert/strict'

test('usage is kept in a file when there is no Postgres', async () => {
  delete process.env.PGHOST; process.env.SIP_USAGE_FILE = ':memory:'
  const { recentKeys, save, totalOf, usageOf } = await import('./db.js'), one = { key: 'k', owner: 'me', model: 'm', read: 9, cached: 0, written: 1 }
  await save({ ...one, cost: 70n }); await save({ ...one, cost: 5n }); await save({ ...one, key: 'x', owner: 'you', cost: 1000n })
  assert.equal(await totalOf('k'), 75n); assert.equal(await totalOf('new'), 0n); assert.deepEqual((await recentKeys()).sort(), ['k', 'x'])
  const { days, rows } = await usageOf('me'), today = new Date().toISOString().slice(0, 10)
  assert.deepEqual(days.map(d => ({ ...d })), [{ day: today, cost: '75', requests: 2 }]); assert.deepEqual(rows.map(r => r.cost), ['5', '70']); assert.equal(rows[0].at.slice(0, 10), today)
})
