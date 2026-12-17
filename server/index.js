// Runs the Sip server on this computer. On Cloudflare, functions/v1 does the same.
import { chmodSync, readFileSync } from 'node:fs'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { CONTRACT } from '../src/chain.js'
import { makeSip } from './core.js'
import { serve } from './node.js'
import { checkUrl, safeFetch } from './safe-fetch.js'
import { makeWallet } from './wallet.js'

setDefaultAutoSelectFamilyAttemptTimeout(3000) // Node gives up on an address after 250 ms, too short for far away servers

const { env } = process, AI = env.AI_URL || 'https://modelflare.dev/v1/chat/completions', AI_KEY = env.AI_KEY || env.api // any OpenAI-style address
const PORT = Number(env.PORT ?? 4181), CHARGE_EVERY = Number(env.SIP_CHARGE_EVERY ?? 60_000), LOCAL_SHOP = env.SIP_LOCAL_SHOP // the one local address agents may pay, for the demo

export function openFile(path) {
  const file = new DatabaseSync(path)
  if (path !== ':memory:') chmodSync(path, 0o600)
  file.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  const all = async (sql, ...values) => file.prepare(sql).all(...values).map(row => ({ ...row }))
  return { all, async batch(list) { file.exec('begin'); try { for (const [sql, ...values] of list) file.prepare(sql).run(...values); file.exec('commit') } catch (e) { file.exec('rollback'); throw e } } }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, value] of [['SIP_SERVER_SECRET', env.SIP_SERVER_SECRET], ['AI_KEY', AI_KEY]]) if (!value) { console.error(`Missing ${name} in .env`); process.exit(1) }
  const working = new Set()
  const sip = makeSip({
    db: openFile(env.SIP_USAGE_FILE ?? fileURLToPath(new URL('./sip.db', import.meta.url))), wallet: makeWallet(env.SIP_SERVER_SECRET),
    ai: (body, signal) => fetch(AI, { method: 'POST', body: JSON.stringify(body), signal, headers: { authorization: 'Bearer ' + AI_KEY, 'content-type': 'application/json' } }),
    web: { check: text => checkUrl(text, LOCAL_SHOP), fetch: (url, options) => safeFetch(url, options, LOCAL_SHOP) },
    later: promise => { working.add(promise); promise.catch(e => console.error(e)).finally(() => working.delete(promise)) },
  })
  const server = serve(sip.handle, PORT, () => console.log(`Sip on http://127.0.0.1:${PORT}/v1 and /mcp, contract ${CONTRACT}`))
  const settle = () => sip.settle().catch(e => console.error('settle:', e.message)), timer = setInterval(settle, CHARGE_EVERY)
  settle() // what was still owed when the server stopped
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { clearInterval(timer); server.close(); await Promise.allSettled(working); await settle(); process.exit() })
}
