// Connects a wallet. Both kinds end up as { name, address, sign(xdr), signText(text) }.
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import * as freighter from '@stellar/freighter-api'
import { PASSPHRASE, signInDigest, walletBalance } from './chain.js'

const KEY = 'sip.testwallet', USED = 'sip.wallet'

/** On testnet money is free, so an empty wallet gets some instead of a dead end. */
async function fill(address) {
  if (await walletBalance(address)) return
  const r = await fetch('https://friendbot.stellar.org?addr=' + address)
  if (!r.ok) throw new Error('Couldn’t get test XLM. Please try again.')
}

async function connectFreighter() {
  if (!(await freighter.isConnected()).isConnected) throw new Error('Freighter isn’t installed in this browser. Get it at freighter.app, or use a test wallet.')
  const { address, error } = await freighter.requestAccess()
  if (error || !address) throw new Error('Freighter wasn’t connected.')
  if ((await freighter.getNetwork()).networkPassphrase !== PASSPHRASE) throw new Error('Switch Freighter to Test Net, then try again.')
  await fill(address)
  return {
    name: 'Freighter', address,
    async sign(xdr) {
      const r = await freighter.signTransaction(xdr, { address, networkPassphrase: PASSPHRASE })
      if (r.error || !r.signedTxXdr) throw new Error('You cancelled it in Freighter. No money moved.')
      return r.signedTxXdr
    },
    async signText(text) {
      const r = await freighter.signMessage(text, { address, networkPassphrase: PASSPHRASE })
      if (r.error || !r.signedMessage) throw new Error('You cancelled it in Freighter.')
      return typeof r.signedMessage === 'string' ? r.signedMessage : btoa(String.fromCharCode(...r.signedMessage))
    },
  }
}

/** A throwaway testnet key. It belongs to the Google account, or to this browser when there are no accounts. Never do this with real money. */
async function connectTest(secret) {
  const key = Keypair.fromSecret(secret ?? localStorage.getItem(KEY) ?? Keypair.random().secret())
  if (!secret) localStorage.setItem(KEY, key.secret())
  await fill(key.publicKey())
  return {
    name: 'Test wallet', address: key.publicKey(),
    async sign(xdr) { const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE); tx.sign(key); return tx.toXDR() },
    async signText(text) { return btoa(String.fromCharCode(...key.sign(await signInDigest(text)))) },
  }
}

/** The test key in this browser, until an account takes it over. */
export const localSecret = () => localStorage.getItem(KEY)
export const forgetLocal = () => { localStorage.removeItem(KEY); localStorage.removeItem(USED) }

const KINDS = { freighter: connectFreighter, test: connectTest }
export const connect = (kind, secret) => KINDS[kind](secret)
export const remember = kind => localStorage.setItem(USED, kind)
export const lastUsed = () => KINDS[localStorage.getItem(USED)] && localStorage.getItem(USED)
export const disconnect = () => localStorage.removeItem(USED) // the test key stays, so its money isn't lost
