// What the dashboard knows: the wallet, and what the contract and our server say about it.
import { createContext, useContext, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { loadUsage } from './api.js'
import { free, balance, history, keysOf, signInText, walletBalance } from './chain.js'
import { format } from './money.js'
import { OFFERED, short, tokensFor } from './prices.js'
import { say, useXlm } from './ui.jsx'

export const Sip = createContext(null)
/** { wallet, open(popup), names, rename(id, name) } */
export const useSip = () => useContext(Sip)

const EVERY = { refetchInterval: 15_000 } // stops by itself while the tab is hidden
const EMPTY = { money: 0n, pocket: 0n, keys: [] }
export function useAccount() {
  const { address } = useSip().wallet
  const { data, isError } = useQuery({
    queryKey: ['chain', address, 'account'], ...EVERY,
    queryFn: async () => { const [money, can, pocket, keys] = await Promise.all([balance(address), free(address), walletBalance(address), keysOf(address)]); return { money, free: can, pocket, keys } },
  })
  return { ...(data ?? EMPTY), ready: !!data, isError }
}
export function useHistory() { const { address } = useSip().wallet; return useQuery({ queryKey: ['chain', address, 'history'], queryFn: () => history(address), ...EVERY }).data }

export function useNameOf() {
  const { names } = useSip(), { keys } = useAccount()
  return id => { const i = keys.findIndex(k => k.id === id); return names[id] ?? (i < 0 ? 'A key' : 'Key ' + (keys.length - i)) }
}
export function useWorth() { const { data: dollars } = useXlm(); return n => dollars ? `$${(Number(n) / 1e7 * dollars).toFixed(2)}, about ${short(tokensFor(Number(n) / 1e7 * dollars, OFFERED[0]))} tokens` : '' }
export const neat = n => format(n, n >= 10_000_000n ? 2 : 4)
export const spent = n => format(n, n < 1000n ? 7 : 4) // tiny amounts must not look like zero
export const onStellar = hash => 'https://stellar.expert/explorer/testnet/tx/' + hash

// ---------- Usage, from our server ----------
const SESSION = 'sip.session'
/** Varial asks the person, so only do it when they click. The test wallet just signs. */
async function session(wallet, ask) {
  const old = localStorage.getItem(SESSION) ?? ''
  if (old.startsWith(wallet.address) && Number(old.split('.')[1]) > Date.now() + 60_000) return old
  if (!ask && wallet.name === 'Varial') return null
  const until = Date.now() + 86_400_000, fresh = `${wallet.address}.${until}.${await wallet.signText(signInText(wallet.address, until))}`
  localStorage.setItem(SESSION, fresh); return fresh
}
export function useUsage() {
  const { wallet } = useSip(), client = useQueryClient(), queryKey = ['usage', wallet.address]
  const { data, error } = useQuery({ queryKey, retry: false, ...EVERY, async queryFn() {
    const pass = await session(wallet)
    if (!pass) return { locked: true }
    try { return await loadUsage(pass) } catch (e) { if (e.status === 401) localStorage.removeItem(SESSION); throw e }
  } })
  const ask = useMutation({ mutationFn: () => session(wallet, true), onSuccess: () => client.invalidateQueries({ queryKey }) })
  const problem = ask.error ?? error
  return { days: data?.days, rows: problem ? [] : data?.rows ?? [], ready: !!data, locked: data?.locked, problem, unlock: ask.mutate }
}

// ---------- Sending something to Stellar ----------
/** Runs one transaction. `step` is where it is now, for the text on the button. */
export function useSend() {
  const { wallet } = useSip(), client = useQueryClient(), [step, setStep] = useState('')
  const tell = text => { setStep(text); if (text) say(text) }
  const job = useMutation({
    mutationFn: action => action({ address: wallet.address, async sign(xdr) { tell(wallet.name === 'Varial' ? 'Approve it in Varial…' : 'Signing…'); const signed = await wallet.sign(xdr); tell('Sending to Stellar…'); return signed } }),
    onMutate: () => tell('Getting ready…'),
    onSettled: () => { tell(''); client.invalidateQueries({ queryKey: ['chain', wallet.address] }) },
  })
  /** The result, or null if it didn't work. Then `oops` says why. */
  const send = action => job.mutateAsync(action).catch(e => { console.warn(e); return null })
  return { send, step, busy: job.isPending, oops: job.error?.message }
}
