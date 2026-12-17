import assert from 'node:assert/strict'
import test from 'node:test'
import { openFile } from './index.js'
import { makeStore } from './store.js'

const world = async () => { const store = makeStore(openFile(':memory:')); await store.see('k', 'ann', 0); return store }
const ask = { key: 'k', owner: 'ann', amount: 60, dollars: .5, ms: 60_000, what: 'm', limit: 100, balance: 1000 }
const use = { key: 'k', owner: 'ann', model: 'm', cost: 40, read: 9, written: 1, dollars: .2 }

test('two requests can’t both get the last of a key’s money', async () => {
  const s = await world(), first = await s.hold(ask)
  assert.ok(first); assert.equal(await s.hold(ask), undefined) // over the key's limit
  assert.equal(await s.hold({ ...ask, key: 'k', amount: 41, limit: 1e15, balance: 100 }), undefined) // over the person's balance
  await s.spend(first, use); await s.spend(first, use) // the second does nothing
  assert.equal(await s.see('k', 'ann', 0), 40); assert.equal(await s.owed('ann'), 40); assert.ok(await s.hold(ask))
  assert.deepEqual(await s.today('ann'), { everyone: .7, mine: .7 }); assert.equal((await s.today('bob')).mine, 0)
})
test('a charge is settled once, and knows its tokens and transaction', async () => {
  const s = await world(); await s.spend(await s.hold(ask), use)
  const [due] = await s.due(); assert.deepEqual([due.used, due.read, due.written], [40, 9, 1])
  await s.trying('k', 40)
  assert.equal(await s.see('k', 'ann', 40), 40) // the contract has it before we wrote it down: not a second cost
  assert.equal((await s.due()).length, 0)
  await s.spend(await s.hold(ask), { ...use, cost: 5 }); await s.settled((await s.due())[0], 'tx2')
  assert.equal((await s.usageOf('ann')).rows[0].tx, 'tx2'); assert.equal((await s.usageOf('ann')).days[0].cost, '45')
  assert.equal(await s.see('k', 'ann', 60), 60) // another server charged 15
})
test('an unclear payment keeps its money aside, and only one server charges at a time', async () => {
  const s = await world(), id = await s.hold({ ...ask, ms: -1 })
  assert.equal(await s.held('k'), 0) // too old, the request is gone
  await s.signed(id, 'proof', 5); assert.equal(await s.held('k'), 60); assert.equal((await s.unsure()).length, 1)
  assert.equal(await s.lock('stellar', 'a', 1000), true); assert.equal(await s.lock('stellar', 'b', 1000), false)
  await s.unlock('stellar', 'b'); assert.equal(await s.lock('stellar', 'b', 1000), false)
  await s.unlock('stellar', 'a'); assert.equal(await s.lock('stellar', 'b', 1000), true)
})
