// The popups: pay in or take out, make or change a key, and the new key itself.
import { useEffect, useRef, useState } from 'react'
import { openCodeSetup, tryKey } from './api.js'
import { deposit, hashKey, setKey, withdraw } from './chain.js'
import { format, parse, tidy } from './money.js'
import { OFFERED } from './prices.js'
import { neat, onStellar, spent, useAccount, useNameOf, useSend, useSip, useWorth } from './sip.js'
import { Copy, PixelKey, say } from './ui.jsx'

const KEEP = 20_000_000n // an account must keep 1 XLM, and fees need a little
const plain = n => format(n).replace(/,/g, '')

function Dialog({ busy, children, ...rest }) {
  const ref = useRef(), { open } = useSip()
  useEffect(() => { ref.current.showModal(); const first = ref.current.querySelector('[data-first]'); first?.focus(); first?.select?.() }, [])
  return <dialog ref={ref} onCancel={e => { if (busy) e.preventDefault() }} onClose={() => open(null)} {...rest}>{children}</dialog>
}
const Close = ({ busy }) => <button type="button" className="x" aria-label="Close" data-close disabled={busy} onClick={e => e.currentTarget.closest('dialog').close()} />

export function Pay({ add }) {
  const { wallet } = useSip(), { money, free, pocket } = useAccount(), worth = useWorth(), { send, step, busy, oops } = useSend()
  const [amount, setAmount] = useState(add ? '25' : ''), [done, setDone] = useState(null)
  const room = add ? (pocket > KEEP ? pocket - KEEP   : 0n) : free, n = parse(amount) ?? 0n, over = n > room && !busy
  const me = `${wallet.name} ${wallet.address.slice(0, 4)}…${wallet.address.slice(-4)}`, presets = add ? ['10', '25', '50', '100'] : ['Half', 'All']
  async function go(e) {
    e.preventDefault(); if (busy || !n || over) return
    const sent = await send(w => add ? deposit(w, n) : withdraw(w, n))
    if (!sent) return
    const text = add ? `${format(n)} XLM is in.` : `${format(n)} XLM is back in your wallet.`
    setDone({ text, hash: sent.hash }); say(text)
  }
  return <Dialog id="pay" aria-labelledby="payTitle" busy={busy}>
    <div className="side">
      <p id="payTitle">{add ? 'Pay into Sip' : 'Take back from Sip'}</p>
      <p className="sum"><b>{format(n)}</b> XLM</p>
      <p>{n ? worth(n) : ''}</p>
    </div>
    {done ? <div className="done">
      <svg className="tick" viewBox="0 0 11 8" aria-hidden="true"><path d="M0 4h2v2H0zM2 6h2v2H2zM4 4h2v2H4zM6 2h2v2H6zM8 0h2v2H8z" /></svg>
      <h3>{done.text}</h3>
      <a href={onStellar(done.hash)} target="_blank" rel="noopener">See it on Stellar</a>
      <button type="button" className="pill wide" autoFocus onClick={e => e.currentTarget.closest('dialog').close()}>Done</button>
    </div> : <form onSubmit={go} noValidate>
      <Close busy={busy} />
      <label>Amount<span className="amount"><input id="amount" data-first inputMode="decimal" autoComplete="off" maxLength="17" placeholder="0" disabled={busy} value={amount} onChange={e => setAmount(tidy(e.target.value))} /> XLM</span></label>
      <p className="chips" id="presets">{presets.map(t => <button key={t} type="button" disabled={busy} onClick={() => setAmount(t === 'All' ? plain(room) : t === 'Half' ? plain(room / 2n) : t)}>{t}</button>)}</p>
      <dl><div><dt>From</dt><dd>{add ? me : 'Your Sip balance'}</dd></div><div><dt>To</dt><dd>{add ? 'Your Sip balance' : me}</dd></div><div><dt>Can use</dt><dd>{neat(room)} XLM</dd></div></dl>
      <button className="pill wide" id="payGo" disabled={busy || !n || over}>{step || `${add ? 'Pay' : 'Withdraw'} ${format(n)} XLM`}</button>
      <p className="oops" role="alert">{over ? add || n > money ? 'That’s more than you have.' : 'The rest is promised to your keys.' : oops}</p>
      {!add && money > free && <p className="hint">{neat(money - free)} XLM is promised to your keys. Turn one off, and about 7 minutes later you can take it out.</p>}
    </form>}
  </Dialog>
}

/** Without `item` it makes a new key. */
export function Edit({ item }) {
  const { open, rename } = useSip(), nameOf = useNameOf(), { send, step, busy, oops } = useSend()
  const [name, setName] = useState(''), [limit, setLimit] = useState(item?.limit ? plain(item.limit) : '20'), [wrong, setWrong] = useState('')
  async function go(e) {
    e.preventDefault(); if (busy) return
    const n = parse(limit); setWrong(n ? '' : 'Enter a limit above 0.')
    if (!n) return
    if (item) { if (await send(w => setKey(w, item.hash, n))) open(null); return }
    // The key is made here, in the browser. Stellar only gets its hash and Sip's server never stores it.
    const secret = 'sip_' + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
    const hash = await hashKey(secret), id = Array.from(hash, b => b.toString(16).padStart(2, '0')).join('')
    if (!await send(w => setKey(w, hash, n))) return
    if (name.trim()) rename(id, name.trim())
    open({ made: { secret, id } })
  }
  return <Dialog id="edit" className="small" aria-labelledby="editTitle" busy={busy}>
    <form onSubmit={go} noValidate>
      <Close busy={busy} />
      <h3 id="editTitle">{item ? nameOf(item.id) : 'New key'}</h3>
      {!item && <label>Name<input className="text" id="name" maxLength="24" autoComplete="off" placeholder="My laptop" data-first value={name} onChange={e => setName(e.target.value)} /></label>}
      <label>Most it can ever spend<span className="amount"><input id="limit" inputMode="decimal" autoComplete="off" maxLength="17" placeholder="0" data-first={item ? '' : undefined} value={limit} onChange={e => setLimit(tidy(e.target.value))} /> XLM</span></label>
      <p className="hint">{item?.spent ? `It already used ${spent(item.spent)} XLM, and that counts.` : 'When it gets there, the key stops.'}</p>
      <button className="pill wide" id="editGo" disabled={busy}>{step || (item ? 'Save limit' : 'Make key')}</button>
      <p className="oops" role="alert">{wrong || oops}</p>
    </form>
  </Dialog>
}

export function Made({ secret, id }) {
  const { money } = useAccount(), [answer, setAnswer] = useState({})
  async function test() {
    setAnswer({ text: 'Asking the AI…', busy: true })
    try {
      if (!money) throw new Error('Add some XLM first. Then this key can pay.')
      setAnswer({ text: await tryKey(secret) })
    } catch (e) { setAnswer({ text: e.message, bad: true }) }
  }
  return <Dialog id="made" aria-labelledby="madeTitle">
    <div className="side"><div id="madeKey"><PixelKey id={id} /></div></div>
    <div className="reveal">
      <Close />
      <h3 id="madeTitle">Copy your key now.</h3>
      <p>Sip doesn’t keep it, so you won’t see it again.</p>
      <code id="secret">{secret}</code>
      <Copy className="pill wide" text={secret}>Copy key</Copy>
      <ol>
        <li><span>Paste this in your terminal</span><Copy text={'export SIP_API_KEY=' + secret}>Copy</Copy></li>
        <li><span>Save this as <code>opencode.json</code></span><Copy text={openCodeSetup(OFFERED)}>Copy</Copy></li>
        <li><span>Run <code>opencode</code></span></li>
      </ol>
      <p className="try"><button type="button" className="pill plain small" id="try" disabled={answer.busy} onClick={test}>Test the key</button><span id="answer" role="status" className={answer.bad ? 'bad' : ''}>{answer.text}</span></p>
    </div>
  </Dialog>
}
