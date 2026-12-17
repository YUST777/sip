// Runs the whole thing for real on testnet with a new test wallet. Start the server first, then: npm run try
// The AI answers cost real money from the API account, well under a cent.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import { PASSPHRASE, balance, deposit, free, hashKey, keyInfo, setKey, withdraw } from '../src/chain.js'
import { OFFERED } from '../src/prices.js'

const API = (process.env.SIP_URL ?? 'https://sipx.pages.dev') + '/v1', MODEL = OFFERED[1].name, XLM = 10_000_000n
const me = Keypair.random()
const wallet = { address: me.publicKey(), async sign(xdr) { const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE); tx.sign(me); return tx.toXDR() } }
const newKey = () => 'sip_' + randomBytes(32).toString('base64url')
const ask = (key, more = {}) => fetch(API + '/chat/completions', {
  method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
  body: JSON.stringify({ model: MODEL, messages: [{ role: 'user', content: 'Reply with one word: the color of the sky.' }], max_tokens: 200, ...more }),
})
const step = (name, value = '') => console.log('ok  ' + name, value)

assert.ok((await fetch('https://friendbot.stellar.org?addr=' + me.publicKey())).ok)
step('new wallet', me.publicKey())
step('put in 5 XLM', (await deposit(wallet, 5n * XLM)).hash)

const key = newKey(), hash = await hashKey(key)
step('made a key with a limit of 1 XLM', (await setKey(wallet, hash, XLM)).hash)

const answer = await ask(key), said = await answer.json()
assert.equal(answer.status, 200, JSON.stringify(said))
step('the AI answered', JSON.stringify([said.choices[0].message.content, said.usage.prompt_tokens, said.usage.completion_tokens]))

const stream = await (await ask(key, { stream: true })).text()
assert.ok(stream.includes('[DONE]') && /"prompt_tokens":\d/.test(stream))
step('streaming works')

assert.equal((await ask(newKey())).status, 401)
step('an unknown key is refused')

await assert.rejects(withdraw(wallet, 5n * XLM), /promised/)
step('money that is promised to a key can’t leave')

const tiny = newKey()
await setKey(wallet, await hashKey(tiny), 1n)
assert.equal((await ask(tiny)).status, 402)
step('a key at its limit is refused')

console.log('...waiting for the server to charge the contract')
// All of it, not just the first charge: a second one would change the balance while we withdraw it.
const { used } = await (await fetch(API + '/balance', { headers: { authorization: 'Bearer ' + key } })).json(), all = BigInt(Math.round(used * 1e7))
let info
for (let i = 0; i < 60 && (info = await keyInfo(hash)).spent < all; i++) await new Promise(r => setTimeout(r, 2000))
assert.ok(all > 0n && info.spent === all && all < XLM, `used ${all}, charged ${info.spent}`)
const left = await balance(wallet.address)
assert.equal(left + info.spent, 5n * XLM)
step('charged on Stellar', Number(info.spent) / 1e7 + ' XLM')

await setKey(wallet, hash, 0n); await setKey(wallet, await hashKey(tiny), 0n)
assert.equal((await ask(key)).status, 402)
step('the key is off')
console.log('...waiting until its last charges had their time')
for (let i = 0; i < 260 && await free(wallet.address) < left; i++) await new Promise(r => setTimeout(r, 2000))
step('took back ' + Number(left) / 1e7 + ' XLM', (await withdraw(wallet, left)).hash)
assert.equal(await balance(wallet.address), 0n)
