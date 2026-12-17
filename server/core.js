// The Sip server itself. A Sip key can ask an AI (OpenAI-style), pay x402 APIs, or do both through MCP.
// Every spend works the same: check the contract, set the most it could cost aside, do it, then charge what it really cost.
// It only uses what browsers have too, so the same code runs on Cloudflare (functions/) and on a computer (index.js).
import { Keypair } from '@stellar/stellar-sdk'
import { balance, hashKey, keyInfo, signInDigest, signInText } from '../src/chain.js'
import { OFFERED, xlmPrice } from '../src/prices.js'
import { plan, toXlm, usageCost, usageReader } from './bill.js'
import { mcp } from './mcp.js'
import { makeStore } from './store.js'
import { pickOffer } from './wallet.js'

const MAX_BODY = 1_000_000
const refuse = (status, message) => Object.assign(new Error(message), { status })
const inXlm = n => Number(n) / 1e7
const wait = ms => new Promise(r => setTimeout(r, ms))
const toHex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const fromHex = text => Uint8Array.from(text.match(/../g), x => parseInt(x, 16))
const safeJson = text => { try { return JSON.parse(text) } catch { return undefined } }

let rate = { at: 0, price: 0 }
async function price() {
  if (Date.now() - rate.at > 60_000) {
    try { rate = { at: Date.now(), price: await xlmPrice() } }
    catch { if (Date.now() - rate.at > 600_000) throw refuse(503, 'Can’t get the XLM price right now.') }
  }
  return rate.price
}

/**
 * db: see store.js. wallet: see wallet.js. ai(request, signal): answers like OpenAI, as a Response.
 * web: { check(address), fetch(url, options) }, for addresses that agents choose.
 * caps: { output, everyone, person }, the longest answer in tokens, and dollars of AI a day. later(promise) keeps working after the answer is sent.
 * chain: what the contract says about a key and a balance, and what one XLM costs. Only the tests give their own.
 */
export function makeSip({ db, wallet, ai, web, caps = {}, later, chain = { keyInfo, balance, price } }) {
  const store = makeStore(db)

  /** What this key can still spend, counting use that isn't on Stellar yet. */
  async function open(secret) {
    if (!/^sip_[\w-]{43}$/.test(secret ?? '')) throw refuse(401, 'That isn’t a Sip key.')
    const hash = await hashKey(secret), id = toHex(hash), info = await chain.keyInfo(hash)
    if (!info) throw refuse(401, 'Sip doesn’t know this key.')
    const before = await store.owed(info.owner), money = Number(await chain.balance(info.owner)), limit = Math.min(Number(info.limit), 9e15)
    const total = await store.see(id, info.owner, Number(info.spent)), [after, held] = await Promise.all([store.owed(info.owner), store.held(id)])
    const safe = money - Math.max(0, before - after) // a charge may land while we read, so take the careful number
    return { key: { id, owner: info.owner, total }, limit, balance: safe, available: Math.min(limit - total - held, safe - after) }
  }
  async function hold({ key, limit, balance }, amount, what, ms, dollars = 0) {
    const id = await store.hold({ key: key.id, owner: key.owner, amount, dollars, ms, what, limit, balance })
    if (!id) throw refuse(402, 'Other requests are using the rest of this key’s money. Try again in a moment.')
    return id
  }

  // ---------- Charging the contract ----------
  async function locked(job, tries = 1) {
    const me = crypto.randomUUID(), hold = () => store.lock('stellar', me, 45_000)
    while (!await hold()) { if (!--tries) return false; await wait(1000) }
    try { await job(hold) } finally { await store.unlock('stellar', me) }
    return true
  }
  /** Asks Stellar about x402 payments that weren't clear yet. */
  async function ask() {
    for (const h of await store.unsure()) {
      const { yes, ledger } = await wallet.used(h.proof).catch(() => ({ yes: false, ledger: 0 }))
      if (yes) await store.spend(h.id, { key: h.key, owner: h.owner, model: h.what, cost: h.amount })
      else if (ledger > h.last) await store.release(h.id)
    }
  }
  /** Sends what was used to the contract, one key after another. Whoever has the lock does it for everyone. */
  async function settle() {
    let more = true, failed = false
    while (more) {
      await ask()
      if (!(await store.due()).length) break
      more = await locked(async hold => {
        for (const k of await store.due()) {
          await hold(); await store.trying(k.id, k.used)
          try {
            const { hash } = await wallet.charge(fromHex(k.id), k.used, k.read, k.written)
            await store.settled(k, hash)
            console.log(`charged ${k.id.slice(0, 8)} ${inXlm(k.used - k.settled)} XLM for ${k.read} + ${k.written} tokens ${hash}`)
          } catch (e) {
            // It stays owed. Stellar's servers are sometimes behind and refuse for no reason, so always try again.
            failed = true
            console.error(`not charged ${k.id.slice(0, 8)}: ${e.message} ${String(e.detail ?? '').slice(0, 300)}`)
            await store.wait(k.id, e.code ? 60_000 : 10_000)
          }
        }
      })
    }
    return failed
  }
  const settleLater = () => later((async () => {
    if (await settle()) { await wait(11_000); await settle() }
  })().catch(e => console.error('settle:', e.message)))

  // ---------- AI ----------
  async function chat(secret, body, size) {
    const [xlm, at] = await Promise.all([chain.price(), open(secret)]), { key } = at
    const { model, send, most, dollars } = plan(body, size, at.available, xlm, caps.output)
    if (caps.everyone) {
      const { everyone, mine } = await store.today(key.owner)
      if (mine + dollars > caps.person) throw refuse(429, 'That’s all the free AI for one wallet today. It starts again at 00:00 UTC. Or run your own server, see /docs/server.')
      if (everyone + dollars > caps.everyone) throw refuse(429, 'Today’s free AI is used up. It starts again at 00:00 UTC. Or run your own server, see /docs/server.')
    }
    const id = await hold(at, most, model.name, 360_000, dollars)
    /** Some AIs forget the token counts. Then a careful guess: four letters are about one token. */
    const finish = async (usage, letters) => {
      usage ??= { prompt_tokens: Math.ceil(size / 4), completion_tokens: Math.ceil(letters / 4) }
      const paid = usageCost(model, usage)
      await store.spend(id, {
        key: key.id, owner: key.owner, model: model.name, cost: Math.min(most, toXlm(paid, xlm)), dollars: paid,
        read: usage.prompt_tokens, cached: usage.prompt_tokens_details?.cached_tokens, written: usage.completion_tokens,
      })
      if (send.stream) settleLater()
    }
    let answer
    try {
      answer = await ai(send, AbortSignal.timeout(300_000)) // less than the contract's grace time, so a charge is never too late
      if (!answer.ok) {
        const error = (await answer.json().catch(() => null))?.error
        console.error(`AI said ${answer.status}: ${error?.code ?? ''} ${error?.message ?? ''}`)
        throw [400, 429].includes(answer.status) ? refuse(answer.status, error?.message ?? 'The AI refused that.') : refuse(502, 'The AI isn’t available right now.')
      }
      if (!send.stream) {
        const said = await answer.json()
        await finish(said.usage, (said.choices?.[0]?.message?.content ?? '').length)
        return said
      }
    } catch (e) {
      await store.release(id)
      if (e.status) throw e
      console.error(e); throw refuse(502, 'The AI isn’t available right now.')
    }
    const { readable, writable } = new TransformStream(), out = writable.getWriter(), reader = usageReader()
    later((async () => {
      // Keeps reading if they leave, so the count stays right.
      try { for await (const chunk of answer.body) { reader.push(chunk); out.write(chunk).catch(() => {}) } } catch (e) { console.error('the AI stopped:', e.message) }
      await finish(reader.usage, reader.letters)
      await out.close().catch(() => {})
    })())
    return new Response(readable, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } })
  }

  // ---------- x402 ----------
  /** Calls an API for an agent, and pays it if it asks for money. */
  async function pay(secret, { url: address, method = 'GET', body, max_xlm: max = 1 }) {
    const url = web.check(address)
    if (!url) throw refuse(400, 'Give a public https:// address.')
    if (!['GET', 'POST'].includes(method) || (body != null && typeof body !== 'string') || !(max > 0 && max < 1e9)) throw refuse(400, 'Check method, body and max_xlm.')
    await open(secret) // no free fetching for strangers
    const sends = method === 'POST' && body ? { accept: 'application/json', 'content-type': 'application/json' } : { accept: 'application/json' }
    const call = async headers => {
      try { return await web.fetch(url, { method, body: method === 'POST' ? body : undefined, headers: { ...sends, ...headers } }) }
      catch (e) { throw refuse(502, 'Can’t reach that API: ' + (e.cause?.message ?? e.message)) }
    }

    const first = await call()
    if (first.status !== 402) return { status: first.status, body: first.text, paid_xlm: 0 }
    let required
    try { required = wallet.x402.getPaymentRequiredResponse(first.header, safeJson(first.text)) } catch { throw refuse(502, 'That API wants money, but not with x402.') }
    const chosen = pickOffer(required)
    if (!chosen) throw refuse(502, 'That API doesn’t take USDC or XLM on Stellar testnet.')

    const cost = chosen.xlm ? Number(chosen.xlm) : toXlm(chosen.dollars, await chain.price())
    if (inXlm(cost) > max) throw refuse(402, `It costs ${inXlm(cost)} XLM, and max_xlm is ${max}. Nothing was paid.`)
    const at = await open(secret), { key, available } = at
    if (cost > available) throw refuse(402, `It costs ${inXlm(cost)} XLM, but this key has ${inXlm(Math.max(0, available))} left. Nothing was paid.`)
    const what = 'x402 ' + url.host, id = await hold(at, cost, what, 360_000)
    const charge = async () => { await store.spend(id, { key: key.id, owner: key.owner, model: what, cost }) }
    let payment
    try {
      if (chosen.dollars && !await wallet.hasUsdc(chosen.dollars)) await locked(() => wallet.buyUsdc(chosen.dollars), 25)
      payment = await wallet.sign(required, chosen)
      await store.signed(id, payment.proof, payment.last) // written down first, so it is charged even if this server stops now
    } catch (e) { console.error(e); await store.release(id); throw refuse(502, 'Couldn’t prepare the payment. Nothing was paid.') }

    // From here the API holds a signed payment. Only Stellar decides if it was used, whatever the API says.
    const paid = () => wallet.used(payment.proof).then(r => r.yes, () => false)
    const watch = () => later((async () => {
      for (let i = 0; i < 6; i++) { await wait(4000); if (await paid()) return charge() } // after that, settle() keeps asking
    })())
    let second
    try { second = await call(payment.headers) } catch (e) { watch(); throw e }
    if (!await paid()) { watch(); return { status: second.status, body: second.text, paid_xlm: 0, note: 'Not paid yet. If the API takes the payment later, it will be charged.' } }
    await charge()
    let receipt; try { receipt = wallet.x402.getPaymentSettleResponse(second.header).transaction } catch { /* some APIs don't send one */ }
    return { status: second.status, body: second.text, paid_xlm: inXlm(cost), receipt }
  }

  /** The tools an agent gets, tied to one key. */
  const agent = secret => ({
    async balance() {
      const { key, limit, available } = await open(secret)
      return `This key can still spend ${inXlm(Math.max(0, available))} XLM. Its limit is ${inXlm(limit)} XLM and it used ${inXlm(key.total)}.`
    },
    async ask({ prompt, model }) {
      const body = { model, messages: [{ role: 'user', content: prompt }] }, said = await chat(secret, body, JSON.stringify(body).length * 3)
      return said.choices[0].message.content ?? 'The AI ran out of room before it answered.'
    },
    pay: input => pay(secret, input),
  })

  // ---------- Requests ----------
  async function readBody(request) {
    if (Number(request.headers.get('content-length')) > MAX_BODY) throw refuse(413, 'That request is too big.')
    const text = await request.text(), size = new TextEncoder().encode(text).length
    if (size > MAX_BODY) throw refuse(413, 'That request is too big.')
    try { return { size, body: JSON.parse(text) } } catch { throw refuse(400, 'That isn’t JSON.') }
  }
  const secretOf = request => /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1]

  /** Only the wallet itself can see its usage. It signs a short text that stops working after a day. */
  async function usage(request) {
    const [, address, until, signature] = /^Wallet (G[A-Z2-7]{55})\.(\d{13})\.([A-Za-z0-9+/=]{88})$/.exec(request.headers.get('authorization') ?? '') ?? []
    const left = Number(until) - Date.now()
    let good = false
    try { good = left > 0 && left < 90_000_000 && Keypair.fromPublicKey(address).verify(Buffer.from(await signInDigest(signInText(address, Number(until)))), Buffer.from(signature, 'base64')) } catch { /* not a real address */ }
    if (!good) throw refuse(401, 'Sign in with your wallet again.')
    return store.usageOf(address)
  }

  const ROUTES = {
    'GET /v1/models': () => ({ object: 'list', data: OFFERED.map(m => ({ id: m.name, object: 'model', owned_by: m.maker })) }),
    'POST /v1/chat/completions': async r => { const { body, size } = await readBody(r); return chat(secretOf(r), body, size) },
    'POST /v1/pay': async r => pay(secretOf(r), (await readBody(r)).body ?? {}),
    'GET /v1/balance': async r => {
      const { key, limit, available } = await open(secretOf(r))
      return { left: inXlm(Math.max(0, available)), used: inXlm(key.total), limit: inXlm(limit), dollars: await chain.price().catch(() => null) }
    },
    'GET /v1/usage': usage,
    'POST /mcp': async r => { const { body } = await readBody(r), secret = secretOf(r); await open(secret); return mcp(r, body, agent(secret)) },
  }
  return {
    settle,
    async handle(request) {
      const path = new URL(request.url).pathname
      // Any site may call this. A key is needed for everything that matters, and there are no cookies to steal.
      const open = r => { const headers = new Headers(r.headers); headers.set('access-control-allow-origin', '*'); return new Response(r.body, { status: r.status, headers }) }
      if (request.method === 'OPTIONS') return open(new Response(null, { status: 204, headers: { 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version', 'access-control-allow-methods': 'GET, POST' } }))
      try {
        const route = ROUTES[request.method + ' ' + path]
        if (!route) throw path === '/mcp' ? refuse(405, 'Use POST.') : refuse(404, 'Nothing here.')
        const answer = await route(request)
        settleLater() // also finishes what an earlier request had no time for
        return open(answer instanceof Response ? answer : Response.json(answer, { headers: { 'cache-control': 'no-store' } }))
      } catch (e) {
        if (!e.status) console.error(e)
        return open(Response.json({ error: { message: e.status ? e.message : 'Something broke in Sip.', type: 'sip_error', code: e.status ?? 500 } }, { status: e.status ?? 500 }))
      }
    },
  }
}
