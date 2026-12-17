// The dashboard: connect a wallet, pay in, make keys, take the rest back. Balances come from the contract.
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { googleButton, me, register, saveNames, signIn, signOut, walletSecret } from './account.js'
import { API, claudeSetup, codeOf, openCodeSetup } from './api.js'
import { setKey } from './chain.js'
import { Edit, Made, Pay } from './dialogs.jsx'
import { format, parse, tidy } from './money.js'
import { OFFERED, both, price } from './prices.js'
import { Face, Icon, Side, useSide } from './side.jsx'
import { Sip, neat, onStellar, spent, useAccount, useHistory, useNameOf, useSend, useSip, useUsage, useWorth } from './sip.js'
import { sky } from './sky.js'
import { Canvas, Copy, Logo, PixelKey, drift, useXlm } from './ui.jsx'
import { connect, disconnect, forgetLocal, lastUsed, localSecret, remember } from './wallet.js'
import './app.css'

const PAGES = [['/app', 'Overview', 'home'], ['/app/keys', 'API keys', 'key'], ['/app/usage', 'Usage', 'bars'], ['/app/payments', 'Payments', 'swap'], ['/app/setup', 'Setup', 'plug']]

export function Dashboard() {
  const [wallet, setWallet] = useState(null), [popup, open] = useState(null), [wide, toggle] = useSide(), path = useLocation({ select: l => l.pathname.replace(/\/$/, '') })
  const [names, setNames] = useState(() => JSON.parse(localStorage.getItem('sip.names') ?? '{}')) // only on this device, they are nobody else's business
  useEffect(() => { const was = document.title; document.title = 'Sip dashboard'; return () => { document.title = was } }, [])
  const client = useQueryClient(), { data: account, error, refetch } = useQuery({ queryKey: ['me'], queryFn: me, retry: 1, staleTime: Infinity }), user = account?.user
  const setUser = user => client.setQueryData(['me'], a => ({ ...a, user }))
  if (error && !account) return <Cover title="Can’t reach Sip."><p className="lead">{error.message}</p><p className="actions"><button className="pill" onClick={() => refetch()}>Try again</button></p></Cover>
  if (!account) return null
  if (account?.client && !user) return <SignIn client={account.client} onUser={setUser} />
  async function leave() { disconnect(); setWallet(null); if (user) { await signOut().catch(e => console.warn(e)); setUser(null) } }
  const enter = w => { setNames(n => ({ ...user?.names, ...n })); setWallet(w) }
  if (!wallet) return user ? <Wallet user={user} onUser={setUser} onLeave={leave} onWallet={enter} /> : <Gate onWallet={enter} />
  const rename = (id, name) => { const all = { ...names, [id]: name }; localStorage.setItem('sip.names', JSON.stringify(all)); setNames(all); if (user) saveNames(all).catch(e => console.warn(e)) }
  return <Sip value={{ wallet, open, names, rename }}>
    {path === '/app/connect' ? <Outlet /> : <div className={'shell' + (wide ? '' : ' thin')} id="home">
      <Side open={wide} toggle={toggle} logo={mark => <Logo aria-label="Sip">{mark}</Logo>}>
        <nav aria-label="Dashboard" style={{ '--at': PAGES.findIndex(([to]) => to === path) }}>{PAGES.map(([to, name, icon]) => <Link key={to} to={to} activeOptions={{ exact: true }} data-tip={wide ? null : name}><Icon name={icon} /><span>{name}</span></Link>)}</nav>
        <span className="net">Testnet</span>
        <div className="account">
          <Face id={wallet.address} />
          <div><b>{user?.name ?? wallet.name}</b><Copy className="" id="address" title="Copy your address" text={wallet.address}>{wallet.address.slice(0, 4)}…{wallet.address.slice(-4)}</Copy></div>
          <button id="leave" aria-label={user ? 'Sign out' : 'Disconnect'} data-tip={user ? 'Sign out' : 'Disconnect'} onClick={leave}><Icon name="leave" /></button>
        </div>
      </Side>
      <main><Trouble /><Outlet /></main>
    </div>}
    {popup?.pay && <Pay add={popup.pay === 'add'} />}
    {popup?.edit && <Edit item={popup.edit.id ? popup.edit : null} />}
    {popup?.made && <Made {...popup.made} />}
  </Sip>
}
const Trouble = () => useAccount().isError && <p className="oops" role="alert">Can’t reach Stellar right now. Trying again.</p>

const Cover = ({ title, children }) => <section className="hero" id="gate"><Canvas id="sky" aria-hidden="true" draw={c => sky(c, .62, drift)} /><Logo /><h1>{title}</h1>{children}</section>
const Oops = ({ children }) => <p className="oops" id="gateError" role="alert">{children}</p>

// ---------- 1. Google ----------
function SignIn({ client, onUser }) {
  const box = useRef(), [oops, setOops] = useState('')
  useEffect(() => { googleButton(box.current, client, token => { setOops(''); signIn(token).then(r => onUser(r.user)).catch(e => setOops(e.message)) }).catch(e => setOops(e.message)) }, [])
  return <Cover title="Sign in."><p className="lead">Your wallet comes with your account.</p><div className="google" ref={box} /><Oops>{oops}</Oops></Cover>
}

// ---------- 2. The account's wallet. Picked once, then it opens by itself ----------
const brief = address => address.slice(0, 4) + '…' + address.slice(-4)
function Wallet({ user, onUser, onLeave, onWallet }) {
  const [trying, setTrying] = useState(''), [oops, setOops] = useState(''), mine = user.wallet
  const attempt = async (kind, job) => { setOops(''); setTrying(kind); try { await job() } catch (e) { setOops(e.message); setTrying('') } }
  const add = kind => attempt(kind, async () => {
    const wallet = await connect(kind), { user } = await register({ kind, address: wallet.address, secret: kind === 'test' ? localSecret() : undefined })
    if (kind === 'test') forgetLocal() // the account has it now
    onUser(user); onWallet(wallet)
  })
  const open = () => attempt(mine.kind, async () => {
    const wallet = await connect(mine.kind, mine.kind === 'test' ? await walletSecret() : undefined)
    if (wallet.address !== mine.address) throw new Error(`Your account uses ${brief(mine.address)}. Pick that one in Freighter, then try again.`)
    onWallet(wallet)
  })
  useEffect(() => { if (mine) open() }, [])
  const door = (kind, name, go, plain = '') => <button className={'pill' + plain} data-wallet={kind} disabled={!!trying} onClick={go}>{trying === kind ? 'One moment…' : name}</button>
  const bye = <button className="other" onClick={onLeave}>Use another account</button>
  if (mine && trying === mine.kind) return <Cover title={`Hi ${user.name}.`}><p className="lead">Opening your wallet…</p></Cover>
  if (mine) return <Cover title={`Hi ${user.name}.`}><p className="lead">Your wallet is {brief(mine.address)}.</p>
    <p className="actions">{door(mine.kind, mine.kind === 'test' ? 'Open it' : 'Open Freighter', open)}{mine.kind === 'freighter' && door('new', 'Switch to the one in Freighter now', () => add('freighter'), ' plain')}</p><Oops>{oops}</Oops>{bye}</Cover>
  return <Cover title={`Hi ${user.name}.`}><p className="lead">Pick a wallet for your account. You do this once.</p>
    <p className="actions">{door('test', 'Make me one', () => add('test'))}{door('freighter', 'Use my Freighter', () => add('freighter'), ' plain')}</p><Oops>{oops}</Oops>{bye}</Cover>
}

/** Only for a Sip without Google sign-in, such as someone's own copy. */
function Gate({ onWallet }) {
  const [trying, setTrying] = useState(''), [oops, setOops] = useState('')
  async function enter(kind) {
    setOops(''); setTrying(kind)
    try { const wallet = await connect(kind); remember(kind); onWallet(wallet) } catch (e) { setOops(e.message); setTrying('') }
  }
  useEffect(() => { if (lastUsed()) enter(lastUsed()) }, [])
  const door = (kind, name, plain = '') => <button className={'pill' + plain} data-wallet={kind} disabled={!!trying} onClick={() => enter(kind)}>{trying === kind ? 'Connecting…' : name}</button>
  return <Cover title="Connect your wallet."><p className="lead">It pays, and only it can take the money back.</p>
    <p className="actions">{door('freighter', 'Freighter')}{door('test', 'Use a test wallet', ' plain')}</p><Oops>{oops}</Oops></Cover>
}

// ---------- Pages ----------
const Page = ({ name, children }) => <div data-page={name}>{children}</div>
const WHEN = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }

function PayButton({ take, small, plain, children }) {
  const { open } = useSip(), { money } = useAccount()
  return <button className={'pill' + (plain ? ' plain' : '') + (small ? ' small' : '')} data-pay={take ? 'take' : 'add'} disabled={take && !money} onClick={() => open({ pay: take ? 'take' : 'add' })}>{children}</button>
}
function Money() { const { money, ready } = useAccount(); return <p className="big"><b data-money>{ready ? neat(money) : '–'}</b> XLM</p> }

export function Overview() {
  const { money, ready } = useAccount(), worth = useWorth(), { rows, days } = useUsage()
  return <Page name="overview">
    <h1>Overview</h1>
    <section className="money">
      <Canvas id="pool" aria-hidden="true" draw={c => sky(c, .5, drift)} />
      <div><p>Balance</p><Money /><p data-worth>{ready && worth(money) || ' '}</p></div>
      <p className="actions"><PayButton>Add XLM</PayButton><PayButton take plain>Withdraw</PayButton></p>
    </section>
    <section><div className="title"><h2>Spent</h2><span>Last 14 days</span></div>{rows.length > 0 && <Chart days={days} />}<UsageNote /></section>
    <section><div className="title"><h2>Latest</h2><Link to="/app/payments">See all</Link></div><Log most={5} /></section>
  </Page>
}

const LINE = { deposited: () => 'Added', withdrawn: () => 'Withdrawn', charged: (e, nameOf) => 'Spent by ' + nameOf(e.key), key_set: (e, nameOf) => nameOf(e.key) + (e.limit ? ' limit set' : ' turned off') }
function Log({ most }) {
  const list = useHistory(), nameOf = useNameOf()
  if (!list) return null
  if (!list.length) return <p className="empty">Nothing yet.</p>
  return <ol className="log">{list.slice(0, most).map((e, i) => <li key={e.hash + i}>
    <span>{LINE[e.what]?.(e, nameOf) ?? e.what}</span>
    <b className={e.what === 'deposited' ? 'in' : ''}>{e.what === 'key_set' ? (e.limit ? format(e.limit, 4) + ' XLM' : '') : (e.what === 'deposited' ? '+' : '−') + format(e.amount) + ' XLM'}</b>
    <a href={onStellar(e.hash)} target="_blank" rel="noopener">{e.at.toLocaleString([], WHEN)}</a>
  </li>)}</ol>
}

export function Keys() {
  const { open } = useSip(), { keys, ready } = useAccount()
  return <Page name="keys">
    <div className="title"><h1>API keys</h1><button className="pill small" id="new" onClick={() => open({ edit: {} })}>New key</button></div>
    <ul className="keys" id="keyList">{keys.map(k => <Key key={k.id} item={k} />)}</ul>
    {ready && !keys.length && <p className="empty" id="noKeys">No keys yet. Make one, then paste it in OpenCode.</p>}
  </Page>
}
/** The desktop app opens this page with the hash of a key it made. Saying yes lets that key spend. */
export function Connect() {
  const { open, rename } = useSip(), { money, keys, ready, isError } = useAccount(), { send, step, busy, oops } = useSend()
  const id = useLocation({ select: l => l.hash }), [limit, setLimit] = useState('20'), [wrong, setWrong] = useState('')
  if (!/^[0-9a-f]{64}$/.test(id)) return <Cover title="Open the Sip app."><p className="lead">Press Continue with Google there.</p></Cover>
  async function go(e) {
    e.preventDefault(); if (busy) return
    const n = parse(limit); setWrong(n ? '' : 'Enter a limit above 0.')
    if (n && await send(w => setKey(w, Uint8Array.from(id.match(/../g), x => parseInt(x, 16)), n))) rename(id, 'Sip app')
  }
  if (keys.some(k => k.id === id)) return <Cover title="You’re in."><p className="lead">{money ? 'Go back to the Sip app. You can close this page.' : 'Add some XLM, so the app can pay for the AI.'}</p>{!money && <p className="actions"><button className="pill" data-pay="add" onClick={() => open({ pay: 'add' })}>Add XLM</button></p>}</Cover>
  return <Cover title="Is this your app?">
    <p className="lead">Say yes only if the Sip app on your computer shows this code.</p>
    <p className="code">{codeOf(id)}</p>
    <form className="connect" onSubmit={go} noValidate>
      <label>Most it can ever spend<span className="amount"><input id="limit" inputMode="decimal" autoComplete="off" maxLength="17" value={limit} onChange={e => setLimit(tidy(e.target.value))} /> XLM</span></label>
      <button className="pill" id="connectGo" disabled={busy || !ready}>{step || 'Yes, sign in'}</button>
    </form>
    <Oops>{wrong || oops || (isError && 'Can’t reach Stellar right now. Trying again.')}</Oops>
  </Cover>
}
function Key({ item: k }) {
  const { open } = useSip(), nameOf = useNameOf(), { send, step, busy, oops } = useSend()
  const on = k.limit > 0n, used = on ? Math.min(20, Math.ceil(Number(k.spent * 20n) / Number(k.limit))) : 0
  return <li className={on ? '' : 'off'}>
    <PixelKey id={k.id} />
    <div><b>{nameOf(k.id)}</b><small>{oops ?? (on ? `${spent(k.spent)} of ${format(k.limit, 4)} XLM used` : `Off. Used ${spent(k.spent)} XLM`)}</small></div>
    <div className="meter">{Array.from({ length: 20 }, (_, i) => <i key={i} className={i < used ? 'used' : ''} />)}</div>
    <div className="do"><button disabled={busy} onClick={() => open({ edit: k })}>{on ? 'Limit' : 'Turn on'}</button>{on && <button disabled={busy} onClick={() => send(w => setKey(w, k.hash, 0n))}>{step || 'Turn off'}</button>}</div>
  </li>
}

export function Usage() {
  const { rows } = useUsage(), { data: dollars } = useXlm(), nameOf = useNameOf(), count = n => n ? n.toLocaleString('en-US') : '–'
  return <Page name="usage">
    <h1>Usage</h1>
    {rows.length > 0 && <div className="scroll"><table><thead><tr><th scope="col">When</th><th scope="col">Key</th><th scope="col">What</th><th scope="col">Read</th><th scope="col">Written</th><th scope="col">Cost</th></tr></thead>
      <tbody id="usageRows">{rows.map((r, i) => <tr key={r.at + i}><td>{new Date(r.at).toLocaleString([], WHEN)}</td><td>{nameOf(r.key)}</td><td>{r.model.replace(/^x402 /, 'Paid ')}</td><td>{count(r.read)}</td><td>{count(r.written)}</td><td>{both(Number(r.cost) / 1e7, dollars)}</td></tr>)}</tbody></table></div>}
    <UsageNote />
  </Page>
}
function UsageNote() {
  const { rows, ready, locked, problem, unlock } = useUsage()
  if (rows.length || (!ready && !problem)) return null
  return <p className="empty">{locked && !problem ? <button className="pill plain small" onClick={() => unlock()}>Show my usage</button> : problem?.message ?? 'Nothing used yet.'}</p>
}
function Chart({ days }) {
  const { data: dollars } = useXlm()
  const by = new Map(days.map(d => [d.day, d]))
  const list = Array.from({ length: 14 }, (_, i) => { const day = new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10); return { day, cost: BigInt(by.get(day)?.cost ?? 0), requests: by.get(day)?.requests ?? 0 } })
  const top = list.reduce((a, d) => d.cost > a ? d.cost : a, 1n)
  return <div className="chart" id="chart"><span className="top">{both(Number(top) / 1e7, dollars)}</span>{list.map((d, i) => {
    const date = new Date(d.day).toLocaleDateString([], { day: 'numeric', month: 'short', timeZone: 'UTC' }), times = `${d.requests} request${d.requests === 1 ? '' : 's'}`
    return <div key={d.day} className="col" tabIndex={0} role="img" aria-label={`${date}: ${both(Number(d.cost) / 1e7, dollars)}, ${times}`}>
      <i style={{ height: d.cost ? Math.max(2, Number(d.cost * 1000n / top) / 10) + '%' : 0 }} />
      <span className="tip"><b>{both(Number(d.cost) / 1e7, dollars)}</b>{date}, {times}</span><small>{i % 4 === 1 || i === 13 ? date : ''}</small>
    </div>
  })}</div>
}

export function Payments() {
  const { pocket, ready } = useAccount()
  return <Page name="payments">
    <h1>Payments</h1>
    <div className="two">
      <section><p>In Sip</p><Money /><PayButton take plain small>Withdraw</PayButton></section>
      <section><p>In your wallet</p><p className="big"><b>{ready ? neat(pocket) : '–'}</b> XLM</p><PayButton small>Add to Sip</PayButton></section>
    </div>
    <section><div className="title"><h2>History</h2><span>Last two days</span></div><Log most={60} /></section>
  </Page>
}

export const Setup = () => <Page name="setup">
  <h1>Setup</h1>
  <section><h2>OpenCode</h2>
    <p className="line"><span>Save this as <code>opencode.json</code> in your project</span><Copy text={openCodeSetup(OFFERED)}>Copy</Copy></p>
    <p className="hint">It adds the AI models, and lets OpenCode pay for APIs.</p></section>
  <section><h2>Claude Code</h2>
    <p className="line"><span>Run this in your terminal</span><Copy text={claudeSetup}>Copy</Copy></p>
    <p className="hint">Claude can then ask other AIs and pay for APIs. Set <code>SIP_API_KEY</code> first.</p></section>
  <section><h2>API address</h2>
    <p className="line"><code>{API}</code><Copy text={API}>Copy</Copy></p>
    <p className="hint">Use it in any tool that takes an OpenAI-style address and key.</p></section>
  <section><h2>Models</h2>
    <div className="scroll"><table><thead><tr><th scope="col">Name</th><th scope="col">Read 1M</th><th scope="col">Write 1M</th></tr></thead><tbody>{OFFERED.map(m => <tr key={m.name}><td><code>{m.name}</code></td><td>{price(m.input)}</td><td>{price(m.output)}</td></tr>)}</tbody></table></div></section>
</Page>
