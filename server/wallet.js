// The server's own testnet wallet. It receives what people spend, and pays x402 APIs for their agents.
import { Asset, BASE_FEE, Horizon, Keypair, Operation, TransactionBuilder, rpc, xdr } from '@stellar/stellar-sdk'
import { x402Client, x402HTTPClient } from '@x402/core/client'
import { USDC_TESTNET_ADDRESS, createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/client'
import { PASSPHRASE, XLM, charge } from '../src/chain.js'

const SECRET = process.env.SIP_SERVER_SECRET
if (!SECRET) { console.error('Missing SIP_SERVER_SECRET in .env'); process.exit(1) }
const me = Keypair.fromSecret(SECRET), horizon = new Horizon.Server('https://horizon-testnet.stellar.org'), soroban = new rpc.Server('https://soroban-testnet.stellar.org')
const { temporary } = xdr.ContractDataDurability
const USDC = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5') // the testnet one, from Circle
const sign = tx => { tx.sign(me); return tx }

/** Two transactions at once from one account would break each other, so they wait in line. */
let line = Promise.resolve()
const inLine = job => { const mine = line.then(job); line = mine.catch(() => {}); return mine }

export const chargeKey = (hash, total) => inLine(() => charge({ address: me.publicKey(), sign: async text => sign(TransactionBuilder.fromXDR(text, PASSPHRASE)).toXDR() }, hash, total))

// ---------- Most APIs want USDC, people pay us XLM, so we buy USDC on Stellar's own exchange ----------
const STOCK = 5 // dollars to buy at a time
let promised = 0 // USDC in payments that are on their way
async function haveUsdc(need) {
  const account = await horizon.loadAccount(me.publicKey())
  const line = account.balances.find(b => b.asset_code === 'USDC' && b.asset_issuer === USDC.issuer)
  if (line && Number(line.balance) >= need) return
  const buy = Math.max(STOCK, need).toFixed(7)
  const quote = (await horizon.strictReceivePaths([Asset.native()], USDC, buy).call()).records[0]
  if (!quote) throw new Error('Nobody sells USDC for XLM right now.')
  const tx = new TransactionBuilder(account, { fee: String(BASE_FEE * 100), networkPassphrase: PASSPHRASE })
  if (!line) tx.addOperation(Operation.changeTrust({ asset: USDC }))
  tx.addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: (Number(quote.source_amount) * 1.02).toFixed(7), destination: me.publicKey(), destAsset: USDC, destAmount: buy, path: quote.path.map(p => p.asset_type === 'native' ? Asset.native() : new Asset(p.asset_code, p.asset_issuer)) }))
  const { hash } = await horizon.submitTransaction(sign(tx.setTimeout(60).build()))
  console.log(`bought ${buy} USDC ${hash}`)
}

// ---------- x402 ----------
export const x402 = new x402HTTPClient(new x402Client().register('stellar:testnet', new ExactStellarScheme(createEd25519Signer(SECRET, 'stellar:testnet'))))

/** The first way to pay that we can do, as { offer, dollars } or { offer, xlm }. */
export function pickOffer(required) {
  for (const offer of required.accepts ?? []) {
    if (offer.scheme !== 'exact' || offer.network !== 'stellar:testnet' || !/^[1-9]\d{0,14}$/.test(offer.amount) || !(offer.maxTimeoutSeconds <= 300)) continue
    if (offer.asset === USDC_TESTNET_ADDRESS) return { offer, dollars: Number(offer.amount) / 1e7 }
    if (offer.asset === XLM) return { offer, xlm: BigInt(offer.amount) }
  }
  return null
}

/** Signs one payment. Returns the headers for the API, and `paid()`, which asks Stellar if the money really moved. */
export async function signPayment(required, { offer, dollars = 0 }) {
  promised += dollars
  const free = () => { promised -= dollars; dollars = 0 }
  try {
    if (dollars) await inLine(() => haveUsdc(promised))
    const payment = await x402.createPaymentPayload({ ...required, accepts: [offer] })
    // A used signature leaves its number on the chain. A seller can lie about being paid, the chain can't.
    const proof = TransactionBuilder.fromXDR(payment.payload.transaction, PASSPHRASE).operations[0].auth.map(a => a.credentials.addressV2 ?? a.credentials.address).find(Boolean)
    const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({ contract: proof.address, key: xdr.ScVal.scvLedgerKeyNonce(new xdr.ScNonceKey({ nonce: proof.nonce })), durability: temporary }))
    return { headers: x402.encodePaymentSignatureHeader(payment), lastLedger: proof.signatureExpirationLedger, free, async paid() { const r = await soroban.getLedgerEntries(key); return { yes: r.entries.length > 0, ledger: r.latestLedger } } }
  } catch (e) { free(); throw e }
}
