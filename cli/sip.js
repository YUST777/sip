#!/usr/bin/env node
// Sip from the command line, for people and for agents. Testnet only: it keeps a test wallet in a file on this computer.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import { SERVER } from '../src/api.js'
import { CONTRACT, PASSPHRASE, balance, deposit, free, hashKey, history, keyInfo, keysOf, live, setKey, walletBalance, withdraw } from '../src/chain.js'
import { OFFERED } from '../src/prices.js'

const HELP = `Sip: pay for AI and x402 APIs with XLM, from a key with a hard limit. Stellar testnet only.

  sip wallet                      Make a test wallet with free test XLM, or show it
  sip deposit <xlm>               Put XLM in the contract
  sip key new <name> --limit <xlm>  Make a key. The newest one is used by ask and pay
  sip key off <name>              Turn a key off
  sip keys                        Every key, its limit and what it used
  sip ask <question> [--model m]  Ask an AI. Charged per token. --receipt waits for the charge on Stellar
  sip pay <url> [--max-xlm 1]     Call an API. If it asks for money with x402, Sip pays
  sip withdraw <xlm|all>          Take money back. Turn keys off first: it frees their money after about 7 minutes
  sip contract                    What happens in the contract right now
  sip models                      The AI models

  --json   Answer in JSON. Errors are JSON too, and the exit code is 1

SIP_URL       The Sip server for ask and pay (https://sipx.pages.dev)
SIP_API_KEY   Use this key instead of the newest one
SIP_CONTRACT  Use another contract
SIP_HOME      Where the wallet file is (~/.config/sip)`

const HOME = process.env.SIP_HOME ?? join(homedir(), '.config', 'sip'), FILE = join(HOME, 'wallet.json')
const fail = message => { throw new Error(message) }
const xlm = n => Number(n) / 1e7
/** "1.5" to 15000000n. Never through a float. */
export function stroops(text) {
  const [, whole, part = ''] = /^(\d{1,9})(?:\.(\d{1,7}))?$/.exec(text ?? '') ?? fail('Give an amount of XLM, like 5 or 0.5.')
  const n = BigInt(whole) * 10_000_000n + BigInt(part.padEnd(7, '0'))
  return n || fail('The amount must be more than 0.')
}

function load() { try { return JSON.parse(readFileSync(FILE, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return null; throw e } }
function save(data) { mkdirSync(HOME, { recursive: true, mode: 0o700 }); writeFileSync(FILE, JSON.stringify(data, null, 2), { mode: 0o600 }) }
function open() {
  const data = load() ?? fail('No wallet yet. Run: sip wallet'), pair = Keypair.fromSecret(data.secret)
  return { data, address: pair.publicKey(), async sign(text) { const tx = TransactionBuilder.fromXDR(text, PASSPHRASE); tx.sign(pair); return tx.toXDR() } }
}
const keyNow = () => process.env.SIP_API_KEY ?? load()?.keys.at(-1)?.key ?? fail('No key yet. Run: sip key new <name> --limit 1')
async function call(path, body) {
  const key = keyNow()
  const r = await fetch(SERVER + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }).catch(() => fail(`No Sip server at ${SERVER}. Is SIP_URL right?`))
  const data = await r.json()
  return r.ok ? data : fail(data.error.message)
}

// Each command gives [what to print, the same as data].
const COMMANDS = {
  async wallet() {
    if (!load()) {
      const pair = Keypair.random()
      if (!(await fetch('https://friendbot.stellar.org?addr=' + pair.publicKey())).ok) fail('Friendbot isn’t giving out test XLM right now. Try again in a minute.')
      save({ secret: pair.secret(), keys: [] })
    }
    const { address } = open(), [outside, inside] = await Promise.all([walletBalance(address), balance(address)])
    return [`${address}\n${xlm(outside)} XLM in the wallet, ${xlm(inside)} XLM in Sip`, { address, wallet_xlm: xlm(outside), sip_xlm: xlm(inside) }]
  },
  async deposit([amount]) { const w = open(), { hash } = await deposit(w, stroops(amount)); return [`${amount} XLM is in. ${hash}`, { deposited_xlm: Number(amount), tx: hash }] },
  async withdraw([amount]) {
    const w = open(), n = amount === 'all' ? await free(w.address) : stroops(amount)
    if (!n) fail(await balance(w.address) ? 'All of it is promised to your keys. Turn one off, and about 7 minutes later you can take it out.' : 'There is no money in Sip.')
    const { hash } = await withdraw(w, n); return [`Took back ${xlm(n)} XLM. ${hash}`, { withdrawn_xlm: xlm(n), tx: hash }]
  },
  async key([what, name], { limit }) {
    if (!['new', 'off'].includes(what) || !name) fail('Use: sip key new <name> --limit 1, or: sip key off <name>')
    const w = open(), old = w.data.keys.find(k => k.name === name)
    if (what === 'off') { const { hash } = await setKey(w, await hashKey((old ?? fail('No key with that name.')).key), 0n); return [`${name} is off. ${hash}`, { name, limit_xlm: 0, tx: hash }] }
    if (old) fail('You already have a key with that name.')
    const most = stroops(limit ?? fail('Give the key a limit, like --limit 1')), key = 'sip_' + randomBytes(32).toString('base64url')
    const { hash } = await setKey(w, await hashKey(key), most)
    save({ ...w.data, keys: [...w.data.keys, { name, key }] })
    return [`${key}\nIt can spend ${limit} XLM and no more. ${hash}`, { name, key, limit_xlm: xlm(most), tx: hash }]
  },
  async keys() {
    const w = open(), names = Object.fromEntries(await Promise.all(w.data.keys.map(async k => [Buffer.from(await hashKey(k.key)).toString('hex'), k.name])))
    const list = (await keysOf(w.address)).map(k => ({ name: names[k.id] ?? k.id.slice(0, 8), limit_xlm: xlm(k.limit), used_xlm: xlm(k.spent), on: k.limit > 0n }))
    return [list.map(k => `${k.name}: ${k.on ? `used ${k.used_xlm} of ${k.limit_xlm} XLM` : `off, used ${k.used_xlm} XLM`}`).join('\n') || 'No keys yet.', list]
  },
  async ask(words, { model = OFFERED[0].name, receipt }) {
    if (!words.length) fail('Ask something: sip ask "What is a smart contract, in one sentence?"')
    const r = await call('/v1/chat/completions', { model, messages: [{ role: 'user', content: words.join(' ') }] }), answer = r.choices[0].message.content ?? ''
    const tokens = { read: r.usage.prompt_tokens, written: r.usage.completion_tokens }, data = { answer, model, tokens }
    if (!receipt) return [answer, data]
    const id = await hashKey(keyNow()), { used } = await call('/v1/balance')
    for (let i = 0; i < 45; i++) {
      const info = await keyInfo(id), paid = xlm(info.spent) >= used && (await history(info.owner)).find(e => e.what === 'charged' && e.key === Buffer.from(id).toString('hex'))
      if (paid) return [`${answer}\n\nPaid ${xlm(paid.amount)} XLM for ${paid.read} tokens read and ${paid.written} written.\nhttps://stellar.expert/explorer/testnet/tx/${paid.hash}`, { ...data, paid_xlm: xlm(paid.amount), tx: paid.hash }]
      await new Promise(r => setTimeout(r, 2000))
    }
    return [answer + '\n\nThe charge isn’t on Stellar yet. See it later with: sip contract', data]
  },
  async pay([url], { 'max-xlm': most = '1' }) { const r = await call('/v1/pay', { url: url ?? fail('Give the address of an API.'), max_xlm: xlm(stroops(most)) }); return [`${r.paid_xlm ? `Paid ${r.paid_xlm} XLM. ${r.receipt ?? ''}` : r.note ?? 'Nothing was paid.'}\n${r.body}`, r] },
  async contract() {
    const { held, events } = await live(), list = events.slice(0, 10).map(e => ({ what: e.what, xlm: xlm(e.amount ?? e.limit), ...(e.read && { read: Number(e.read), written: Number(e.written) }), at: e.at, tx: e.hash }))
    return [`${CONTRACT}\nHolds ${xlm(held)} XLM\n${list.map(e => `${e.at.toISOString()}  ${e.what}  ${e.xlm} XLM  ${e.read ? `${e.read} + ${e.written} tokens  ` : ''}${e.tx}`).join('\n') || 'Nothing happened in the last two days.'}`, { contract: CONTRACT, holds_xlm: xlm(held), last: list }]
  },
  async models() { return [OFFERED.map(m => `${m.name}  $${m.input} in, $${m.output} out, per million tokens`).join('\n'), OFFERED.map(m => ({ model: m.name, input_usd: m.input, output_usd: m.output }))] },
}

if (import.meta.main ?? process.argv[1]?.endsWith('sip')) {
  const json = process.argv.includes('--json')
  try {
    const { values, positionals: [name, ...rest] } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' }, receipt: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, limit: { type: 'string' }, model: { type: 'string' }, 'max-xlm': { type: 'string' } } })
    if (!name || values.help) console.log(HELP)
    else {
      const [text, data] = await (Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : fail(`There is no "${name}". Run: sip --help`))(rest, values)
      console.log(json ? JSON.stringify(data) : text)
    }
  } catch (e) { console.error(json ? JSON.stringify({ error: e.message }) : e.message); process.exitCode = 1 }
}
