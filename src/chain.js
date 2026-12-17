// Talks to the Sip contract on Stellar testnet. Amounts are BigInts of the smallest unit (1 XLM = 10000000).
import { Account, Contract, TransactionBuilder, nativeToScVal, rpc, scValToNative } from '@stellar/stellar-sdk'

// Your own contract: SIP_CONTRACT for the server, VITE_SIP_CONTRACT for the site.
export const CONTRACT = globalThis.process?.env?.SIP_CONTRACT || import.meta.env?.VITE_SIP_CONTRACT || 'CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656'
export const PASSPHRASE = 'Test SDF Network ; September 2015'
const server = new rpc.Server('https://soroban-testnet.stellar.org')
export const XLM = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'
const NOBODY = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF' // reading needs a sender, but no real one

const MESSAGES = { 1: 'Bad amount.', 2: 'Not enough money in Sip.', 3: 'That key belongs to someone else.', 4: 'No such key.', 5: 'Over the key’s limit.', 6: 'You can have 20 keys. Turn an old one back on instead.', 7: 'That money is promised to your keys. Turn a key off, wait about seven minutes for its last charges, then take it out.', 10: 'You don’t have enough XLM for that.' }
function explain(error) {
  const code = /Error\(Contract, #(\d+)\)/.exec(error)?.[1]
  return Object.assign(new Error(MESSAGES[code] ?? 'Stellar refused that.'), { code: Number(code) || null, detail: error })
}

const addr = a => nativeToScVal(a, { type: 'address' })
const i128 = n => nativeToScVal(n, { type: 'i128' })
const bytes = b => nativeToScVal(b, { type: 'bytes' })
const build = (account, method, args, contract = CONTRACT) => new TransactionBuilder(account, { fee: '100000', networkPassphrase: PASSPHRASE })
  .addOperation(new Contract(contract).call(method, ...args)).setTimeout(60).build()

/** Stellar's test network is sometimes too busy. Only for reading: sending money twice would be bad. */
export async function again(job, waits = [300, 900, 2000]) {
  for (const wait of waits) { try { return await job() } catch { await new Promise(r => setTimeout(r, wait)) } }
  return job()
}
const read = (method, ...args) => readFrom(CONTRACT, method, ...args)
async function readFrom(contract, method, ...args) {
  const sim = await again(() => server.simulateTransaction(build(new Account(NOBODY, '0'), method, args, contract)))
  if (rpc.Api.isSimulationError(sim)) throw explain(sim.error)
  return scValToNative(sim.result.retval)
}

/** `wallet` is { address, sign(xdr) }, the same shape for a test key and a browser wallet. */
async function write(wallet, method, ...args) {
  const tx = build(await server.getAccount(wallet.address), method, args)
  const sim = await server.simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim)) throw explain(sim.error)
  const signed = TransactionBuilder.fromXDR(await wallet.sign(rpc.assembleTransaction(tx, sim).build().toXDR()), PASSPHRASE)
  const sent = await server.sendTransaction(signed)
  if (sent.status === 'ERROR' || sent.status === 'TRY_AGAIN_LATER') throw new Error('Stellar is busy. Please try again.')
  const done = await server.pollTransaction(sent.hash, { attempts: 70, sleepStrategy: () => 1000 })
  if (done.status !== 'SUCCESS') throw new Error(done.status === 'NOT_FOUND' ? 'Still waiting on Stellar.' : 'Stellar could not complete that. No money moved.')
  return { hash: sent.hash, value: done.returnValue && scValToNative(done.returnValue) }
}

/** The contract only ever sees this hash of an API key. Works in the browser and in Node. */
export const hashKey = async key => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))

/** What is in the wallet itself, outside Sip. */
export const walletBalance = owner => readFrom(XLM, 'balance', addr(owner)).catch(e => { if (e.detail) return 0n; throw e }) // a new address has no account yet
export const balance = owner => read('balance', addr(owner))
/** What can be taken out now. The rest is promised to keys that are on. */
export const free = owner => read('free', addr(owner))
export const keyInfo = hash => read('key', bytes(hash)) // { owner, limit, spent }, or nothing
export const deposit = (w, amount) => write(w, 'deposit', addr(w.address), i128(amount))
export const withdraw = (w, amount) => write(w, 'withdraw', addr(w.address), i128(amount))
export const setKey = (w, hash, limit) => write(w, 'set_key', addr(w.address), bytes(hash), i128(limit))
/** The server takes everything a key spent so far. `read` and `written` are the tokens in the new part, for everyone to see. */
export const charge = (w, hash, total, read = 0, written = 0) => write(w, 'charge', bytes(hash), i128(BigInt(total)), nativeToScVal(BigInt(read), { type: 'u64' }), nativeToScVal(BigInt(written), { type: 'u64' }))

const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
/** Every key of a person, newest first: { id, hash, limit, spent }. */
export const keysOf = async owner => (await read('keys', addr(owner))).map(([hash, k]) => ({ id: hex(hash), hash, limit: k.limit, spent: k.spent })).reverse()

const DAYS = 2, CHUNK = 9000 // Stellar answers for at most 10000 ledgers at a time, about 14 hours
/** What happened in the last two days, newest first: { what, amount, limit, key, at, hash }. Of one person, or of everyone. */
export async function history(owner) {
  const { sequence } = await server.getLatestLedger(), who = owner ? addr(owner).toXDR('base64') : '*'
  const parts = await Promise.all(Array.from({ length: Math.ceil(DAYS * 17280 / CHUNK) }, (_, i) => server.getEvents({
    startLedger: sequence - (i + 1) * CHUNK + 1, endLedger: sequence - i * CHUNK + 1, limit: 1000,
    filters: [{ type: 'contract', contractIds: [CONTRACT], topics: [['*', who], ['*', who, '*']] }],
  })))
  return parts.flatMap(p => p.events.reverse()).map(e => {
    const [what, , key] = e.topic.map(scValToNative)
    return { what, key: key && hex(key), ...scValToNative(e.value), at: new Date(e.ledgerClosedAt), hash: e.txHash }
  })
}

/** The contract right now: all the money in it, and what people do with it. */
export async function live() { const [held, events] = await Promise.all([readFrom(XLM, 'balance', addr(CONTRACT)), history()]); return { held, events } }
/** The program that runs on Stellar, as bytes. */
export const wasm = () => server.getContractWasmByContractId(CONTRACT)

// ---------- Proving who you are, without a transaction (SEP-53) ----------
export const signInText = (address, until) => `Let this site read my Sip usage.\nWallet: ${address}\nUntil: ${new Date(until).toISOString()}`
export const signInDigest = async text => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('Stellar Signed Message:\n' + text)))
