// Whole requests, with a pretend Stellar, AI and API. The database and everything in core.js are real.
import assert from 'node:assert/strict'
import test, { beforeEach, mock } from 'node:test'
import { hashKey } from '../src/chain.js'
import { makeSip } from './core.js'
import { openFile } from './index.js'

const SECRET = 'sip_' + 'a'.repeat(43), XLM = 1e7, DEAL = { accepts: [{ scheme: 'exact', network: 'stellar:testnet', amount: '2000000', asset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC', maxTimeoutSeconds: 300 }] }
const ID = Buffer.from(await hashKey(SECRET)).toString('hex')
mock.timers.enable({ apis: ['setTimeout'] }); mock.method(console, 'log', () => {}); mock.method(console, 'error', () => {})

let contract, charges, asked, stellar, api, db, sip, jobs
beforeEach(() => {
  contract = { owner: 'ann', limit: 5 * XLM, spent: 0, balance: 10 * XLM }; charges = []; asked = 0; jobs = []
  stellar = { down: false, used: false, ledger: 100 }; api = { status: 200, takes: true }; db = openFile(':memory:')
  sip = makeSip({
    db, later: job => jobs.push(job), chain: { keyInfo: async () => contract, balance: async () => contract.balance, price: async () => .1 },
    ai: async body => {
      asked++
      const usage = { prompt_tokens: 1000, completion_tokens: 500 }
      if (!body.stream) return Response.json({ choices: [{ message: { content: 'hi' } }], usage })
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: 'hi' } }] })}\n\ndata: ${JSON.stringify({ choices: [], usage })}\n\ndata: [DONE]\n\n`)
    },
    web: { check: text => new URL(text), fetch: async (_, { headers }) => {
      if (!headers.paid) return { status: 402, text: JSON.stringify(DEAL), header: () => null }
      if (api.takes) stellar.used = true
      return { status: api.status, text: 'sunny', header: () => null }
    } },
    wallet: {
      x402: { getPaymentRequiredResponse: () => DEAL, getPaymentSettleResponse: () => ({ transaction: 'tx' }) },
      sign: async () => ({ headers: { paid: 'yes' }, proof: 'proof', last: 150 }), used: async () => ({ yes: stellar.used, ledger: stellar.ledger }),
      async charge(hash, total, read, written) { // like the contract: a total, never an amount to add
        if (stellar.down) throw new Error('Stellar is busy.')
        const amount = total - contract.spent
        assert.ok(total <= contract.limit && amount <= contract.balance)
        contract.spent = total; contract.balance -= amount; charges.push({ amount, read, written }); return { hash: 'tx' + charges.length }
      },
    },
  })
})
const send = async (path, body) => { const r = await sip.handle(new Request('https://sip.test' + path, { method: 'POST', headers: { authorization: 'Bearer ' + SECRET }, body: JSON.stringify(body) })); return { status: r.status, text: await r.text() } }
const chat = more => send('/v1/chat/completions', { model: 'gpt-oss-120b', messages: [{ role: 'user', content: 'hello' }], ...more })
const pay = more => send('/v1/pay', { url: 'https://api.test/weather', ...more })
const PRICE = Math.ceil((1000 * .35 + 500 * .75) / 1e6 / .1 * XLM)

test('an answer is charged once, for its tokens, streamed or not', async () => {
  assert.equal((await chat()).status, 200); await Promise.all(jobs); await sip.settle(); await sip.settle()
  assert.deepEqual(charges, [{ amount: PRICE, read: 1000, written: 500 }])
  assert.match((await chat({ stream: true })).text, /\[DONE\]/); await Promise.all(jobs); await sip.settle()
  assert.deepEqual(charges[1], { amount: PRICE, read: 1000, written: 500 }); assert.equal(charges.length, 2)
})
test('when Stellar is down the bill waits, and is charged once later', async () => {
  stellar.down = true; await chat(); await sip.settle(); await chat(); await sip.settle(); assert.equal(charges.length, 0)
  const { text } = await send('/v1/pay', { url: 'https://api.test/weather', max_xlm: .1 }); assert.match(text, /max_xlm/)
  stellar.down = false; db.all('update keys set wait = 0'); await sip.settle()
  assert.deepEqual(charges, [{ amount: 2 * PRICE, read: 2000, written: 1000 }])
})
test('a key without room never reaches the AI', async () => {
  contract.limit = 10; assert.equal((await chat()).status, 402); assert.equal(asked, 0)
})
test('ten requests at once can’t go over the limit', async () => {
  contract.limit = 5_000_000 // half an XLM: room for two purchases of 0.2
  const all = await Promise.all(Array.from({ length: 10 }, () => pay())); stellar.used = true; await Promise.all(jobs.slice(0, 2)).catch(() => {}); await sip.settle()
  assert.equal(all.filter(r => r.status === 200).length, 2); assert.equal(contract.spent, 4_000_000)
})
test('an API that takes the money and then breaks was still paid, and that is charged', async () => {
  api.status = 500; const { text } = await pay(); assert.equal(JSON.parse(text).paid_xlm, .2); await sip.settle(); assert.equal(contract.spent, 2_000_000)
})
test('a payment nobody took is kept aside until it can’t be used anymore, then given back', async () => {
  api.takes = false; assert.equal(JSON.parse((await pay()).text).paid_xlm, 0); await sip.settle()
  const aside = async () => (await db.all('select count(*) n from holds'))[0].n
  assert.equal(await aside(), 1); stellar.ledger = 151; await sip.settle(); assert.equal(await aside(), 0); assert.equal(contract.spent, 0)
})
test('a payment taken late is found on Stellar and charged once', async () => {
  api.takes = false; await pay(); stellar.used = true; await sip.settle(); await sip.settle()
  assert.deepEqual(charges, [{ amount: 2_000_000, read: 0, written: 0 }]); assert.equal((await db.all('select used from keys where id = ?1', ID))[0].used, 2_000_000)
})
