// The server's own testnet wallet. It receives what people spend, and pays x402 APIs for their agents.
import { Asset, BASE_FEE, Horizon, Keypair, Operation, TransactionBuilder, rpc, xdr } from '@stellar/stellar-sdk'
import { x402Client, x402HTTPClient } from '@x402/core/client'
import { USDC_TESTNET_ADDRESS, createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/client'
import { PASSPHRASE, XLM, charge } from '../src/chain.js'

const USDC = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5') // the testnet one, from Circle
const STOCK = 5 // dollars to buy at a time

/** The first way to pay that we can do, as { offer, dollars } or { offer, xlm }. */
export function pickOffer(required) {
  for (const offer of required.accepts ?? []) {
    if (offer.scheme !== 'exact' || offer.network !== 'stellar:testnet' || !/^[1-9]\d{0,14}$/.test(offer.amount) || !(offer.maxTimeoutSeconds <= 300)) continue
    if (offer.asset === USDC_TESTNET_ADDRESS) return { offer, dollars: Number(offer.amount) / 1e7 }
    if (offer.asset === XLM) return { offer, xlm: BigInt(offer.amount) }
  }
  return null
}

/** charge and buyUsdc send transactions from one account, so only one of them may run at a time. core.js has the lock. */
export function makeWallet(secret) {
  const me = Keypair.fromSecret(secret), horizon = new Horizon.Server('https://horizon-testnet.stellar.org'), soroban = new rpc.Server('https://soroban-testnet.stellar.org')
  const sign = tx => { tx.sign(me); return tx }
  const x402 = new x402HTTPClient(new x402Client().register('stellar:testnet', new ExactStellarScheme(createEd25519Signer(secret, 'stellar:testnet'))))
  const usdcOf = account => account.balances.find(b => b.asset_code === 'USDC' && b.asset_issuer === USDC.issuer)
  return {
    x402,
    charge: (hash, total, read, written) => charge({ address: me.publicKey(), sign: async text => sign(TransactionBuilder.fromXDR(text, PASSPHRASE)).toXDR() }, hash, total, read, written),
    // ---------- Most APIs want USDC, people pay us XLM, so we buy USDC on Stellar's own exchange ----------
    // shortcut: many payments in the same second could need more than the extra dollar. Then those fail and nothing is charged.
    hasUsdc: async need => Number(usdcOf(await horizon.loadAccount(me.publicKey()))?.balance ?? 0) >= need + 1,
    async buyUsdc(need) {
      const account = await horizon.loadAccount(me.publicKey()), buy = Math.max(STOCK, need + 1).toFixed(7)
      const quote = (await horizon.strictReceivePaths([Asset.native()], USDC, buy).call()).records[0]
      if (!quote) throw new Error('Nobody sells USDC for XLM right now.')
      const tx = new TransactionBuilder(account, { fee: String(BASE_FEE * 100), networkPassphrase: PASSPHRASE })
      if (!usdcOf(account)) tx.addOperation(Operation.changeTrust({ asset: USDC }))
      tx.addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: (Number(quote.source_amount) * 1.02).toFixed(7), destination: me.publicKey(), destAsset: USDC, destAmount: buy, path: quote.path.map(p => p.asset_type === 'native' ? Asset.native() : new Asset(p.asset_code, p.asset_issuer)) }))
      const { hash } = await horizon.submitTransaction(sign(tx.setTimeout(60).build()))
      console.log(`bought ${buy} USDC ${hash}`)
    },
    /** Signs one payment. `proof` is how to find out later if it was used, until the ledger `last`. */
    async sign(required, { offer }) {
      const payment = await x402.createPaymentPayload({ ...required, accepts: [offer] })
      // A used signature leaves its number on the chain. A seller can lie about being paid, the chain can't.
      const auth = TransactionBuilder.fromXDR(payment.payload.transaction, PASSPHRASE).operations[0].auth.map(a => a.credentials.addressV2 ?? a.credentials.address).find(Boolean)
      const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({ contract: auth.address, key: xdr.ScVal.scvLedgerKeyNonce(new xdr.ScNonceKey({ nonce: auth.nonce })), durability: xdr.ContractDataDurability.temporary }))
      return { headers: x402.encodePaymentSignatureHeader(payment), proof: key.toXDR('base64'), last: auth.signatureExpirationLedger }
    },
    async used(proof) { const r = await soroban.getLedgerEntries(xdr.LedgerKey.fromXDR(proof, 'base64')); return { yes: r.entries.length > 0, ledger: r.latestLedger } },
  }
}
