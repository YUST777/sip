// Pays a real x402 API on testnet with a new test wallet and a new key. Start the server and the shop first, then: npm run try:x402
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import { OFFERED } from '../src/prices.js'
import { PASSPHRASE, deposit, hashKey, keyInfo, setKey } from '../src/chain.js'

const SIP = process.env.SIP_URL ?? 'http://127.0.0.1:4181', PICTURE = (process.env.SHOP_URL ?? 'http://127.0.0.1:4182') + '/image', SHOP = PICTURE + '?prompt=a+cat+on+the+moon', XLM = 10_000_000n
const me = Keypair.random(), wallet = { address: me.publicKey(), async sign(xdr) { const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE); tx.sign(me); return tx.toXDR() } }
const newKey = async limit => { const key = 'sip_' + randomBytes(32).toString('base64url'); await setKey(wallet, await hashKey(key), limit); return key }
const pay = async (key, body) => { const r = await fetch(SIP + '/v1/pay', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: JSON.stringify(body) }); return [r.status, await r.json()] }
const step = (name, value = '') => console.log('ok  ' + name, value)

assert.ok((await fetch('https://friendbot.stellar.org?addr=' + me.publicKey())).ok)
await deposit(wallet, 5n * XLM)
const key = await newKey(2n * XLM), poor = await newKey(1000n)
step('wallet, 5 XLM and two keys')

const [status, got] = await pay(key, { url: SHOP })
assert.equal(status, 200, JSON.stringify(got)); assert.equal(got.status, 200, JSON.stringify(got)); assert.ok(got.paid_xlm > 0 && got.receipt, JSON.stringify(got))
const link = JSON.parse(got.body).image, picture = await fetch(link); assert.ok(picture.ok && /^image\//.test(picture.headers.get('content-type')), link)
step('paid the picture shop', JSON.stringify(got))

const [over, why] = await pay(poor, { url: SHOP }); assert.equal(over, 402); step('a key without enough is refused', why.error.message)
const [cap, capWhy] = await pay(key, { url: SHOP, max_xlm: .001 }); assert.equal(cap, 402); step('max_xlm is respected', capWhy.error.message)
const [inside] = await pay(key, { url: SIP + '/v1/models' }); assert.equal(inside, 400); step('private addresses are refused')
const [free, page] = await pay(key, { url: 'https://horizon-testnet.stellar.org/fee_stats' }); assert.equal(free, 200); assert.equal(page.paid_xlm, 0); step('a free API costs nothing')
const [city, missing] = await pay(key, { url: PICTURE + '?prompt=x' }); assert.equal(city, 200); assert.equal(missing.paid_xlm, 0); step('a failed answer isn’t paid', JSON.stringify(missing))

const client = new Client({ name: 'try', version: '1' })
await client.connect(new StreamableHTTPClientTransport(new URL(SIP + '/mcp'), { requestInit: { headers: { authorization: 'Bearer ' + key } } }))
step('MCP tools', (await client.listTools()).tools.map(t => t.name).join(', '))
const say = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return (r.isError ? 'ERROR ' : '') + r.content[0].text }
step('MCP balance', await say('sip_balance'))
const drawn = await say('sip_pay_api', { url: PICTURE + '?prompt=a+robot+drinking+tea' }); assert.ok(/^Paid/.test(drawn), drawn); step('MCP pays', drawn.replace(/\n+/g, ' '))
const ai = await say('sip_ask_ai', { prompt: 'Reply with one word: the capital of Egypt.', model: OFFERED[1].name }); assert.match(ai, process.env.SIP_PRACTICE ? /practice AI/ : /Cairo/i); step('MCP asks an AI', ai)
assert.ok(/^ERROR/.test(await say('sip_pay_api', { url: SHOP, max_xlm: .0001 }))); step('MCP says no when it costs too much')
await client.close()
await assert.rejects(new Client({ name: 'x', version: '1' }).connect(new StreamableHTTPClientTransport(new URL(SIP + '/mcp'), { requestInit: { headers: { authorization: 'Bearer nope' } } }))); step('MCP without a key is refused')

console.log('...waiting for the contract')
let info; for (let i = 0; i < 45 && !(info = await keyInfo(await hashKey(key))).spent; i++) await new Promise(r => setTimeout(r, 2000))
assert.ok(info.spent > 0n && info.spent < info.limit); step('charged on Stellar', Number(info.spent) / 1e7 + ' XLM')
if (process.argv[2]) writeFileSync(process.argv[2], key, { mode: 0o600 })
process.exit()
