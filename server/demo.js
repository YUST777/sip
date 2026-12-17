// All of Sip with one command and nothing to set up: npm run demo
// It makes new testnet wallets, deploys its own copy of the contract, and starts the server, the weather shop and the dashboard.
// Then it pays, reaches a limit and withdraws, for real on Stellar testnet. With --check it stops after that.
// Without an AI key the answers come from practice-ai.js. For real ones, set AI_URL and AI_KEY to an OpenAI-style API with the models in src/prices.js.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Asset, Keypair, Operation, TransactionBuilder, nativeToScVal, rpc, scValToNative, Address } from '@stellar/stellar-sdk'
import { PASSPHRASE, XLM } from '../src/chain.js'
import { practiceAI } from './practice-ai.js'

const CHECK = process.argv.includes('--check'), PORT = { site: 4280, server: 4281, shop: 4282, ai: 4283 }
const USDC = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5')
const at = port => 'http://127.0.0.1:' + port, stellar = new rpc.Server('https://soroban-testnet.stellar.org')
const wait = ms => new Promise(r => setTimeout(r, ms))

async function newWallet() {
  const wallet = Keypair.random()
  for (let i = 0; i < 4; i++) { if ((await fetch('https://friendbot.stellar.org?addr=' + wallet.publicKey()).catch(() => null))?.ok) return wallet; await wait(2000) }
  throw new Error('Friendbot isn’t giving out test XLM right now. Please try again in a minute.')
}
async function send(wallet, operation, contract = true) {
  let tx = new TransactionBuilder(await stellar.getAccount(wallet.publicKey()), { fee: '1000000', networkPassphrase: PASSPHRASE }).addOperation(operation).setTimeout(60).build()
  if (contract) tx = await stellar.prepareTransaction(tx)
  tx.sign(wallet)
  const { hash } = await stellar.sendTransaction(tx), done = await stellar.pollTransaction(hash, { attempts: 60, sleepStrategy: () => 1000 })
  if (done.status !== 'SUCCESS') throw new Error('Stellar didn’t take a transaction: ' + hash)
  return done.returnValue && scValToNative(done.returnValue)
}

const running = []
const stop = code => { for (const p of running) p.kill(); process.exit(code) }
process.once('SIGINT', () => stop(0)); process.once('SIGTERM', () => stop(0))
/** Runs one of our programs. Resolves when it ends. */
function run(file, env, args = []) {
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', file, ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'inherit', 'inherit'] })
  running.push(child); return new Promise(done => child.once('exit', done))
}
async function up(url) { for (let i = 0; i < 60; i++) { if (await fetch(url).catch(() => null)) return; await wait(500) } throw new Error('Didn’t start: ' + url) }

try {
  console.log('\n1. New wallets and a new contract on Stellar testnet')
  const [operator, seller] = await Promise.all([newWallet(), newWallet()])
  await send(seller, Operation.changeTrust({ asset: USDC }), false) // so the weather shop can be paid
  const wasmHash = await send(operator, Operation.uploadContractWasm({ wasm: readFileSync(new URL('../contract/sip.wasm', import.meta.url)) }))
  // 12 ledgers are about a minute to charge what a key used before it was turned off. Our own contract gives 84.
  const address = a => nativeToScVal(a, { type: 'address' })
  const contract = await send(operator, Operation.createCustomContract({ address: new Address(operator.publicKey()), wasmHash, salt: randomBytes(32), constructorArgs: [address(XLM), address(operator.publicKey()), nativeToScVal(12, { type: 'u32' })] }))
  console.log('ok  contract https://stellar.expert/explorer/testnet/contract/' + contract)

  const { AI_KEY, AI_URL } = process.env, practice = !(AI_KEY && AI_URL)
  if (practice) practiceAI(PORT.ai)
  console.log('\n2. The server. ' + (practice ? 'Answers come from a practice AI, because AI_URL and AI_KEY aren’t set.' : 'Answers come from ' + AI_URL))
  const env = { SIP_CONTRACT: contract, SIP_LOCAL_SHOP: at(PORT.shop), SIP_URL: at(PORT.server), SHOP_URL: at(PORT.shop) }
  run('server/shop.js', { SHOP_ADDRESS: seller.publicKey(), SHOP_PORT: PORT.shop })
  run('server/index.js', { ...env, SIP_SERVER_SECRET: operator.secret(), PORT: PORT.server, AI_URL: practice ? at(PORT.ai) : AI_URL, AI_KEY: practice ? 'practice' : AI_KEY, SIP_CHARGE_EVERY: 5000, SIP_USAGE_FILE: ':memory:' })
  await Promise.all([up(at(PORT.server) + '/v1/models'), up(at(PORT.shop) + '/weather')])

  console.log('\n3. Pay per token: deposit, key, answer, limit, charge, withdraw')
  if (await run('server/try.js', env)) throw new Error('The pay per token check failed.')
  console.log('\n4. An agent buys from an API with x402')
  const bought = !await run('server/try-x402.js', { ...env, ...(practice && { SIP_PRACTICE: '1' }) })
  if (!bought) console.log('The x402 check failed. It needs x402.org, open-meteo.com and USDC for sale on the testnet exchange. The steps above don’t.')

  console.log('\n5. The same from the command line')
  const home = mkdtempSync(join(tmpdir(), 'sip-')), cli = args => run('cli/sip.js', { ...env, SIP_HOME: home }, args)
  for (const args of [['wallet'], ['deposit', '5'], ['key', 'new', 'demo', '--limit', '1'], ['ask', 'Hello?', '--receipt'], ['keys'], ['key', 'off', 'demo'], ['contract']]) {
    console.log('$ sip ' + args.join(' ')); if (await cli(args)) throw new Error('The command line check failed.')
  }
  if (CHECK) stop(bought ? 0 : 1)

  run('node_modules/vite/bin/vite.js', { VITE_SIP_CONTRACT: contract, VITE_SIP_API: at(PORT.server) + '/v1', SIP_ACCOUNTS: 'off' }, ['--port', PORT.site, '--strictPort'])
  await up(`http://localhost:${PORT.site}/`)
  console.log(`\nTry it yourself: http://localhost:${PORT.site}/app\nPress "Use a test wallet". No account needed.\nCommand line: SIP_URL=${at(PORT.server)} SIP_CONTRACT=${contract} node cli/sip.js\nCtrl+C stops everything.\n`)
} catch (e) { console.error('\n' + e.message); stop(1) }
