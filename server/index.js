// The Sip server. A Sip key can ask an AI (OpenAI-style), pay x402 APIs, or do both through MCP.
// Every spend works the same: check the contract, set the most it could cost aside, do it, then charge what it really cost.
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import http from 'node:http'
import { Keypair } from '@stellar/stellar-sdk'
import { CONTRACT, balance, hashKey, keyInfo, signInDigest, signInText } from '../src/chain.js'
import { OFFERED, xlmPrice } from '../src/prices.js'
import { name, recentKeys, save, setup, totalOf, usageOf } from './db.js'
import { plan, toXlm, usageCost, usageReader } from './bill.js'
import { mcp } from './mcp.js'
import { checkUrl, safeFetch } from './safe-fetch.js'
import { chargeKey, pickOffer, signPayment, x402 } from './wallet.js'

setDefaultAutoSelectFamilyAttemptTimeout(3000) // Node gives up on an address after 250 ms, too short for far away servers

const AI = process.env.AI_URL || 'https://modelflare.dev/v1/chat/completions' // any OpenAI-style address
const PORT = Number(process.env.PORT ?? 4181)
const CHARGE_EVERY = Number(process.env.SIP_CHARGE_EVERY ?? 60_000)
const MAX_BODY = 1_000_000 // also keeps requests under the size where the AI doubles its price
const AI_KEY = process.env.AI_KEY || process.env.api, LOCAL_SHOP = process.env.SIP_LOCAL_SHOP // the one local address agents may pay, for the demo
if (!AI_KEY) { console.error('Missing AI_KEY in .env'); process.exit(1) }

const refuse = (status, message) => Object.assign(new Error(message), { status })
const inXlm = n => Number(n) / 1e7
const wait = ms => new Promise(r => setTimeout(r, ms))

// ---------- What each key used ----------
// The database has every request, so after a restart we know what is still owed.
const keys = new Map() // hash in hex -> { id, hash, owner, total, settled, reserved }
const owed = owner => [...keys.values()].reduce((sum, k) => k.owner === owner ? sum + k.total - k.settled + k.reserved : sum, 0n)

async function load(id, hash, info) {
  if (keys.has(id)) return
  const used = await totalOf(id)
  if (!keys.has(id)) keys.set(id, { id, hash, owner: info.owner, total: used > info.spent ? used : info.spent, settled: info.spent, reserved: 0n })
}

/** What this key can still spend, counting use that isn't on the chain yet. */
async function open(secret) {
  if (!/^sip_[\w-]{43}$/.test(secret ?? '')) throw refuse(401, 'That isn’t a Sip key.')
  const hash = await hashKey(secret), id = Buffer.from(hash).toString('hex')
  const info = await keyInfo(hash)
  if (!info) throw refuse(401, 'Sip doesn’t know this key.')
  await load(id, hash, info)
  const key = keys.get(id), before = owed(info.owner)
  const money = await balance(info.owner), now = owed(info.owner)
  const free = money - (before > now ? before : now) // a charge may land while we read, so take the careful number
  const left = info.limit - key.total - key.reserved
  return { key, limit: info.limit, available: free < left ? free : left }
}

/** Writes down what something cost. Never more than was set aside, so never past the limit. */
async function spend(key, cost, most, what, read = 0, cached = 0, written = 0) {
  if (cost > most) console.error(`cost ${cost}, but only ${most} was set aside`)
  const fair = cost < most ? cost : most
  key.total += fair
  await save({ key: key.id, owner: key.owner, model: what, read, cached, written, cost: fair })?.catch(e => console.error('not saved:', e.message))
  return fair
}

let charging = null
/** Sends what was used to the contract, one key after another. */
const settle = () => charging ??= (async () => {
  for (const k of keys.values()) {
    const total = k.total
    if (total <= k.settled) continue
    try {
      const { hash } = await chargeKey(k.hash, total)
      console.log(`charged ${k.id.slice(0, 8)} ${inXlm(total - k.settled)} XLM ${hash}`)
      k.settled = total
    } catch (e) { console.error(`not charged ${k.id.slice(0, 8)}: ${e.message}`) } // stays owed, so the key is blocked until it's paid
  }
})().finally(() => { charging = null })

let rate = { at: 0, price: 0 }
async function price() {
  if (Date.now() - rate.at > 60_000) {
    try { rate = { at: Date.now(), price: await xlmPrice() } }
    catch { if (Date.now() - rate.at > 600_000) throw refuse(503, 'Can’t get the XLM price right now.') }
  }
  return rate.price
}

// ---------- AI ----------
/** With `res` a streamed answer goes straight to it. Otherwise the whole answer is returned. */
async function chat(secret, body, size, res) {
  const xlm = await price()
  const { key, available } = await open(secret)
  const { model, send, most } = plan(body, size, available, xlm) // nothing may wait between open() and the next line
  key.reserved += most
  try {
    const ai = await fetch(AI, {
      method: 'POST', body: JSON.stringify(send), signal: AbortSignal.timeout(600_000),
      headers: { authorization: 'Bearer ' + AI_KEY, 'content-type': 'application/json' },
    })
    if (!ai.ok) {
      const error = (await ai.json().catch(() => null))?.error
      console.error(`AI said ${ai.status}: ${error?.code ?? ''} ${error?.message ?? ''}`)
      throw [400, 429].includes(ai.status) ? refuse(ai.status, error?.message ?? 'The AI refused that.') : refuse(502, 'The AI isn’t available right now.')
    }
    let usage, answer
    if (send.stream) {
      const reader = usageReader()
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
      for await (const chunk of ai.body) { reader.push(chunk); if (!res.destroyed) res.write(chunk) } // keeps reading if they leave, so the count stays right
      res.end(); usage = reader.usage
    } else { answer = await ai.json(); usage = answer.usage }
    if (usage) await spend(key, toXlm(usageCost(model, usage), xlm), most, model.name, usage.prompt_tokens, usage.prompt_tokens_details?.cached_tokens ?? 0, usage.completion_tokens)
    else console.error('no token count, so nothing was charged') // shortcut: we pay for these. Count the text ourselves if it happens often.
    return answer
  } finally { key.reserved -= most }
}

// ---------- x402 ----------
/** Calls an API for an agent, and pays it if it asks for money. */
async function pay(secret, { url: address, method = 'GET', body, max_xlm: max = 1 }) {
  const url = checkUrl(address, LOCAL_SHOP)
  if (!url) throw refuse(400, 'Give a public https:// address.')
  if (!['GET', 'POST'].includes(method) || (body != null && typeof body !== 'string') || !(max > 0 && max < 1e9)) throw refuse(400, 'Check method, body and max_xlm.')
  await open(secret) // no free fetching for strangers
  const request = { method, body: method === 'POST' ? body : undefined, headers: { accept: 'application/json', ...(method === 'POST' && body && { 'content-type': 'application/json' }) } }
  const call = headers => safeFetch(url, { ...request, headers: { ...request.headers, ...headers } }, LOCAL_SHOP).catch(e => { throw refuse(502, 'Can’t reach that API: ' + (e.cause?.message ?? e.message)) })

  const first = await call()
  if (first.status !== 402) return { status: first.status, body: first.text, paid_xlm: 0 }
  let required
  try { required = x402.getPaymentRequiredResponse(first.header, safeJson(first.text)) } catch { throw refuse(502, 'That API wants money, but not with x402.') }
  const chosen = pickOffer(required)
  if (!chosen) throw refuse(502, 'That API doesn’t take USDC or XLM on Stellar testnet.')

  const cost = chosen.xlm ?? toXlm(chosen.dollars, await price())
  if (inXlm(cost) > max) throw refuse(402, `It costs ${inXlm(cost)} XLM, and max_xlm is ${max}. Nothing was paid.`)
  const { key, available } = await open(secret)
  if (cost > available) throw refuse(402, `It costs ${inXlm(cost)} XLM, but this key has ${inXlm(available > 0n ? available : 0n)} left. Nothing was paid.`)
  key.reserved += cost
  let payment
  const finish = () => { key.reserved -= cost; payment?.free() }
  const charge = async () => { await spend(key, cost, cost, 'x402 ' + url.host); finish() }
  try { payment = await signPayment(required, chosen) } catch (e) { console.error(e); finish(); throw refuse(502, 'Couldn’t prepare the payment. Nothing was paid.') }

  // shortcut: if the server dies in the next seconds, Sip pays this one itself. Save it before sending when payments get big.
  // From here the API holds a signed payment. Only Stellar decides if it was used, whatever the API says.
  const watch = async () => {
    for (;;) {
      const { yes, ledger } = await payment.paid().catch(() => ({ yes: false, ledger: 0 }))
      if (yes) return charge()
      if (ledger > payment.lastLedger) return finish()
      await wait(4000)
    }
  }
  let second
  try { second = await call(payment.headers) } catch (e) { watch(); throw e }
  if (!(await payment.paid().catch(() => ({}))).yes) { watch(); return { status: second.status, body: second.text, paid_xlm: 0, note: 'Not paid yet. If the API takes the payment later, it will be charged.' } }
  await charge()
  let receipt; try { receipt = x402.getPaymentSettleResponse(second.header).transaction } catch { /* some APIs don't send one */ }
  return { status: second.status, body: second.text, paid_xlm: inXlm(cost), receipt }
}
const safeJson = text => { try { return JSON.parse(text) } catch { return undefined } }

/** The tools an agent gets, tied to one key. */
const agent = secret => ({
  async balance() { const { key, limit, available } = await open(secret); return `This key can still spend ${inXlm(available > 0n ? available : 0n)} XLM. Its limit is ${inXlm(limit)} XLM and it used ${inXlm(key.total)}.` },
  async ask({ prompt, model }) { const body = { model, messages: [{ role: 'user', content: prompt }] }; return (await chat(secret, body, Buffer.byteLength(JSON.stringify(body)))).choices[0].message.content },
  pay: input => pay(secret, input),
})

// ---------- Requests ----------
async function readBody(req) {
  const parts = []; let size = 0
  for await (const part of req) { size += part.length; if (size > MAX_BODY) throw refuse(413, 'That request is too big.'); parts.push(part) }
  try { return { size, body: JSON.parse(Buffer.concat(parts).toString()) } } catch { throw refuse(400, 'That isn’t JSON.') }
}
const secretOf = req => /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]
const json = (res, status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)) }

/** Only the wallet itself can see its usage. It signs a short text that stops working after a day. */
async function usage(req) {
  const [, address, until, signature] = /^Wallet (G[A-Z2-7]{55})\.(\d{13})\.([A-Za-z0-9+/=]{88})$/.exec(req.headers.authorization ?? '') ?? []
  const left = Number(until) - Date.now()
  let good = false
  try { good = left > 0 && left < 90_000_000 && Keypair.fromPublicKey(address).verify(Buffer.from(await signInDigest(signInText(address, Number(until)))), Buffer.from(signature, 'base64')) } catch { /* not a real address */ }
  if (!good) throw refuse(401, 'Sign in with your wallet again.')
  return usageOf(address)
}

const ROUTES = {
  'GET /v1/models': (req, res) => json(res, 200, { object: 'list', data: OFFERED.map(m => ({ id: m.name, object: 'model', owned_by: m.maker })) }),
  'POST /v1/chat/completions': async (req, res) => { const { body, size } = await readBody(req), answer = await chat(secretOf(req), body, size, res); if (answer) json(res, 200, answer) },
  'POST /v1/pay': async (req, res) => { const { body } = await readBody(req); json(res, 200, await pay(secretOf(req), body ?? {})) },
  'GET /v1/balance': async (req, res) => { const { key, limit, available } = await open(secretOf(req)); json(res, 200, { left: inXlm(available > 0n ? available : 0n), used: inXlm(key.total), limit: inXlm(limit), dollars: await price().catch(() => null) }) },
  'GET /v1/usage': async (req, res) => json(res, 200, await usage(req)),
  'POST /mcp': async (req, res) => { const { body } = await readBody(req), secret = secretOf(req); await open(secret); await mcp(req, res, body, agent(secret)) },
}
const server = http.createServer(async (req, res) => {
  try {
    // Any site may call this. A key is needed for everything that matters, and there are no cookies to steal.
    res.setHeader('access-control-allow-origin', '*')
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST' }); return res.end() }
    const path = req.url.split('?')[0], route = ROUTES[req.method + ' ' + path]
    if (!route) throw path === '/mcp' ? refuse(405, 'Use POST.') : refuse(404, 'Nothing here.')
    await route(req, res)
  } catch (e) {
    if (!e.status) console.error(e)
    if (res.headersSent) return res.destroy() // too late for an error message
    json(res, e.status ?? 500, { error: { message: e.status ? e.message : 'Something broke in Sip.', type: 'sip_error', code: e.status ?? 500 } })
  }
})

try { await setup() } catch (e) { console.error('Can’t open the database: ' + e.message); process.exit(1) }
for (const id of await recentKeys()) { // charge what was still owed when the server stopped
  const hash = new Uint8Array(Buffer.from(id, 'hex')), info = await keyInfo(hash)
  if (info) await load(id, hash, info)
}
console.log('Usage is kept in ' + name)
server.listen(PORT, '127.0.0.1', () => console.log(`Sip on http://127.0.0.1:${PORT}/v1 and /mcp, contract ${CONTRACT}`))

const timer = setInterval(settle, CHARGE_EVERY)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  clearInterval(timer); server.close()
  await settle(); await settle() // the first may already be running with older numbers
  process.exit()
})
