import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { me } from './account.js'
import { claudeSetup, openCodeSetup } from './api.js'
import { Coin } from './coin.jsx'
import { Demo } from './demo.jsx'
import { tidy } from './money.js'
import { BLUES, shape } from './pixelkey.js'
import { MODELS, OFFERED, cost, price, short, tokensFor } from './prices.js'
import { sky } from './sky.js'
import { Canvas, Copy, Logo, Motion, drift, still, useSteps, useXlm } from './ui.jsx'
import { word } from './word.js'

const REPO = 'https://github.com/YUST777/sip', EXPERT = 'https://stellar.expert/explorer/testnet/', TX = EXPERT + 'tx/', CONTRACT_PAGE = EXPERT + 'contract/CAUEKHQKW6JCQZNHZ2A3ZSLS73ZKEEJLAUBVOC76I66OECTQBXD5HGGX'
function GetKey({ plain, small }) {
  const { data } = useQuery({ queryKey: ['me'], queryFn: me, retry: 1, staleTime: Infinity }) // the dashboard asks the same thing
  return <Link className={'pill' + (plain ? ' plain' : '') + (small ? ' small' : '')} to="/app">{data?.user ? 'Dashboard' : 'Get a key'}</Link>
}

export const Landing = () => <>
  <header className="nav">
    <Logo />
    <nav><a href="#how">How it works</a><a href="#mcp">For agents</a><a href="#app">The app</a><a href="#pricing">Pricing</a><Link to="/docs">Docs</Link></nav>
    <GetKey small />
  </header>
  <main id="top">
    <section className="hero">
      <Canvas id="sky" aria-hidden="true" draw={c => sky(c, .62, drift)} />
      <h1>Pay for AI<br />per token.</h1>
      <p className="lead">Put in some <Coin />. Get a key. Take back what’s left.</p>
      <p className="actions"><GetKey /><a className="pill plain" href="#pricing">See prices</a></p>
      {still && <Motion />}
    </section>
    <OneKey /><How /><Live /><Agents /><Gateway /><Download /><Pricing />
    <footer className="last">
      <div className="foot">
        <div><h2>Start with 10 XLM.</h2><GetKey plain /></div>
        <nav aria-label="Footer"><a href="#key">Your key</a><a href="#how">How it works</a><a href="#mcp">For agents</a><a href="#app">The app</a><a href="#pricing">Pricing</a><Link to="/docs">Docs</Link><Link to="/proof">Proof</Link><a href={REPO}>GitHub</a>{!still && <Motion />}</nav>
      </div>
      <Canvas className="word" id="word" role="img" aria-label="Sip" draw={c => word(c, still)} />
    </footer>
  </main>
</>

// ---------- The desktop app ----------
const TUX = ['...kkkkkk...', '..kkkkkkkk..', '..kwwkkwwk..', '..kwkkkkwk..', '..kkyyyykk..', '..kkkyykkk..', '.kkwwwwwwkk.', 'kkkwwwwwwkkk', 'kkwwwwwwwwkk', 'kkwwwwwwwwkk', 'k.wwwwwwww.k', '..kwwwwwwk..', '.yyyy..yyyy.']
const PANES = ['bbbbbb.bbbbbb', 'bllbbb.bllbbb', 'blbbbb.blbbbb', 'bbbbbb.bbbbbb', 'bbbbbb.bbbbbb', 'bbbbbb.bbbbbb', '.............', 'bbbbbb.bbbbbb', 'bllbbb.bllbbb', 'blbbbb.blbbbb', 'bbbbbb.bbbbbb', 'bbbbbb.bbbbbb', 'bbbbbb.bbbbbb']
const INKS = { k: '#04202e', w: '#fff', y: '#f5a623', b: '#1e7fd0', l: '#8cc4f0' }
const Pixels = ({ rows }) => <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} aria-hidden="true">{rows.flatMap((row, y) => [...row].map((c, x) => INKS[c] && <rect key={x + '.' + y} x={x} y={y} width="1.02" height="1.02" fill={INKS[c]} />))}</svg>
const Download = () => <section className="wrap" id="app">
  <div className="head"><div><h2>Code with sip.code</h2><p>It asks before it pays. Try it. The download needs <a href={REPO + '#your-own-server'}>your own server</a> for now.</p></div>
    <ul className="systems">{[['Linux', TUX, 'sip-linux.AppImage'], ['Windows', PANES, 'sip-windows.exe']].map(([name, rows, file]) => <li key={name}><a href={`${REPO}/releases/latest/download/${file}`}><Pixels rows={rows} /><span><b>{name}</b>Download</span></a></li>)}</ul></div>
  <Demo />
</section>

// ---------- A key made of pixels. An example, nothing is created. ----------
const EXAMPLE = 'sip_example_4f2a91c7'
const PIXELS = shape(EXAMPLE).map(([x, y]) => ({
  '--x': x, '--y': y, '--c': BLUES[Math.random() * Math.random() * 4 | 0], '--w': Math.random() * 420 + 'ms',
  '--fx': (Math.random() - .5) * 620 + 'px', '--fy': (Math.random() - .5) * 420 + 'px',
}))
function OneKey() {
  const stage = useRef(), bits = useRef(), field = useRef(), { data: dollars } = useXlm()
  const step = useSteps(stage, [60, 1700, 900, 650, 650, 650]) // build it, fly, paste, then three lines of chat
  useEffect(() => step === 2 && !still ? fly(bits.current, field.current) : undefined, [step])
  const on = n => step >= n ? 'on' : ''
  return <section className="wrap" id="key">
    <div className="head"><h2>One key.<br />Ready for OpenCode.</h2><p>Make it, paste it, start coding. It works in other tools that take an OpenAI-style key too.</p></div>
    <div className={'stage' + (step || still ? '' : ' making')} ref={stage}>
      <div className="maker"><div className="bits" aria-hidden="true" ref={bits}>{PIXELS.map((style, i) => <i key={i} style={style} />)}</div><code>{EXAMPLE}</code></div>
      <div className="app">
        <p className="bar">OpenCode</p>
        <p className={'field' + (step >= 3 ? ' full' : '')} ref={field}><span>{step >= 3 ? EXAMPLE : 'Paste your key'}</span></p>
        <p className={'mine ' + on(4)} data-on>Add a dark mode switch</p>
        <p className={'reply ' + on(5)} data-on>Done. The switch is in Settings.</p>
        <p className={'bill ' + on(6)} data-on><b>{dollars ? (cost(MODELS[0], 11000, 1480) / dollars).toFixed(4) + ' XLM' : '–'}</b><span>12,480 tokens</span></p>
      </div>
    </div>
    <p className="under"><GetKey /><Copy className="pill plain copy" text={openCodeSetup(OFFERED)}>Copy OpenCode setup</Copy></p>
  </section>
}
/** A copy of the key shrinks into the box. Returns what stops it. */
function fly(bits, field) {
  const a = bits.getBoundingClientRect(), b = field.getBoundingClientRect(), g = bits.cloneNode(true), size = 30 / a.height, x = b.left + 16, y = b.top + 14
  g.classList.add('ghost'); document.body.append(g)
  g.animate([
    { left: a.left + 'px', top: a.top + 'px', transform: 'none' },
    { left: (a.left * .55 + x * .45) + 'px', top: Math.min(a.top, y) - 26 + 'px', transform: `rotate(-9deg) scale(${.5 + size / 2})`, offset: .55 },
    { left: x + 'px', top: y + 'px', transform: `scale(${size})` },
  ], { duration: 900, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' })
  return () => g.remove()
}

// ---------- How it works ----------
const HOW = [
  [{ full: 50 }, '50 XLM', 'Put money in', 'It goes into the contract. Only you can take it out.'],
  [{ lock: 20, full: 30 }, '20 limit', 'Set a limit', 'Your key can never spend more than this.'],
  [{ gone: 12, lock: 8, full: 30 }, '12 used', 'Use AI', 'You pay for the tokens you use, a little at a time.'],
  [{ gone: 12, back: 38 }, '38 back', 'Take the rest', 'Turn off the key and withdraw whenever you want.'],
]
function How() {
  const list = useRef(), seen = useSteps(list, [0])
  return <section className="tint" id="how"><div className="wrap">
    <div className="head"><h2>Your money stays yours.</h2><p>A contract on Stellar holds it, not us. Each square is 1 XLM.</p></div>
    <ol className={'steps' + (seen ? ' seen' : '')} ref={list}>{HOW.map(([cells, big, title, text]) => <li key={title}>
      <div className="grid">{Object.entries(cells).flatMap(([kind, n]) => Array(n).fill(kind)).map((kind, i) => <i key={i} className={kind} style={{ '--i': i }} />)}</div>
      <b>{big}</b><h3>{title}</h3><p>{text}</p>
    </li>)}</ol>
  </div></section>
}

// ---------- The contract, live ----------
const DID = { deposited: 'Money in', withdrawn: 'Money out', key_set: 'Key limit set', charged: 'Paid by a key' }
const ago = at => { const s = Math.max(0, (Date.now() - at) / 1000); return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago' }
const some = n => n && n < 1000n ? '<0.0001' : String(Number((Number(n) / 1e7).toFixed(4)))
function Live() {
  const list = useRef(), seen = useSteps(list, [0])
  // The Stellar library is big, so it loads when someone gets here.
  const { data, isError } = useQuery({ queryKey: ['live'], queryFn: () => import('./chain.js').then(c => c.live()), enabled: !!seen, refetchInterval: 15_000 })
  return <section className="wrap" id="contract">
    <div className="head"><h2>The contract,<br />right now.</h2><p>Every line is a real transaction on Stellar’s test network. Open one to check it.</p>
      <p className="held"><b>{data ? (Number(data.held) / 1e7).toFixed(2) : '–'}</b><span>test XLM inside</span></p>
      <p className="under"><a className="pill" href={CONTRACT_PAGE} target="_blank" rel="noreferrer">Open the contract</a><Link className="pill plain" to="/proof">See the proof</Link></p>
    </div>
    <ol className="events" ref={list} aria-label="Latest transactions">{data?.events.slice(0, 6).map((e, i) => <li key={e.hash + e.what} style={{ '--i': i }}><a href={TX + e.hash} target="_blank" rel="noreferrer">
      <i className={e.what} aria-hidden="true" /><span><b>{DID[e.what] ?? e.what}</b><small>{ago(e.at)} · {e.hash.slice(0, 6)}…{e.hash.slice(-4)}</small></span><strong>{some(e.amount ?? e.limit)} XLM</strong></a></li>)}
      {!data?.events.length && <li className="quiet">{isError ? 'Can’t reach Stellar right now.' : data ? 'Nothing in the last two days.' : 'Asking Stellar…'}</li>}</ol>
  </section>
}

// ---------- Agents ----------
const BOUGHT = [['Asked another AI to check the code', .2], ['Translated 40 pages', 1.5], ['Weather in Cairo', .1]]
function Agents() {
  const list = useRef(), step = useSteps(list, [0, 350, 650, 350, 650, 350, 650]) // a row, then its price, and again
  const left = BOUGHT.reduce((sum, [, n], i) => step > i * 2 + 1 ? sum - n : sum, 20)
  return <section className="blue" id="mcp"><div className="wrap split">
    <div className="head"><h2>Let your agent pay.<br />You set the limit.</h2><p>Add Sip as an MCP server. Your agent can then ask other AIs and buy from APIs by itself.</p>
      <p className="under"><Copy className="pill plain copy" text={claudeSetup}>Copy for Claude Code</Copy><Copy className="pill plain copy" text={openCodeSetup(OFFERED)}>Copy for OpenCode</Copy></p>
    </div>
    <div className="receipt" ref={list}>
      <p className="left"><span>XLM left to spend</span><b>{left.toFixed(2)}</b></p>
      <ol>
        {BOUGHT.map(([what, n], i) => <li key={what} className={step > i * 2 ? 'on' : ''}><span>{what}</span><b>{n.toFixed(2)}</b></li>)}
        <li className={'no' + (step > 6 ? ' on' : '')}><span>Market report<small>Over your limit, so it was stopped</small></span><b>30.00</b></li>
      </ol>
    </div>
  </div></section>
}

const TALK = [
  ['Your agent', 'GET /weather/cairo'], ['Weather API', '402 Payment Required', '0.10 XLM', 'api'],
  ['Sip', 'Under your limit, so it pays', '0.10 XLM', 'pay'], ['Weather API', '200 OK', '24°, clear', 'api'],
]
function Gateway() {
  const list = useRef(), step = useSteps(list, [0, 650, 650, 650])
  return <section className="wrap" id="gateway">
    <div className="head"><h2>The API asks.<br />Sip pays.</h2><p>x402 lets a website charge a program directly. No account, no card, no API key to sign up for.</p></div>
    <ol className="talk" ref={list}>{TALK.map(([who, line, side, kind = ''], i) => <li key={i} className={kind + (step > i ? ' on' : '')}><b>{who}</b><code>{line}</code>{side && <span>{side}</span>}</li>)}</ol>
  </section>
}

// ---------- Pricing ----------
const MAKERS = ['All', ...new Set(MODELS.map(m => m.maker))]
const Was = ({ was, is }) => <td><s><span className="sr">Maker’s price </span>{price(was)}</s>{price(is)}</td>
function Pricing() {
  const [maker, setMaker] = useState('All'), [find, setFind] = useState(''), [budget, setBudget] = useState('50'), [all, setAll] = useState(false)
  const { data: dollars, isError } = useXlm(), section = useRef(), body = useRef(), text = find.trim().toLowerCase()
  const list = MODELS.filter(m => (maker === 'All' || m.maker === maker) && (m.name + ' ' + m.maker).toLowerCase().includes(text))
  const fit = useFit(section, body, list.length, [maker, text, dollars]), shown = all ? list : list.slice(0, fit)
  return <section className="wrap" id="pricing" ref={section}>
    <div className="head"><h2>Pricing</h2><p>Per million tokens, paid only in XLM. {dollars ? `1 XLM is $${dollars.toFixed(3)} now.` : isError ? 'Can’t get the XLM price right now.' : ''}</p></div>
    <div className="filters">
      <label className="search"><span className="sr">Search models</span><input id="find" type="search" placeholder="Search models" autoComplete="off" value={find} onChange={e => setFind(e.target.value)} /></label>
      <div className="chips" id="makers" role="group" aria-label="Maker">{MAKERS.map(m => <button key={m} type="button" aria-pressed={m === maker} onClick={() => { setMaker(m); setAll(false) }}>{m}</button>)}</div>
      <label className="budget">With <input id="budget" inputMode="decimal" maxLength="7" value={budget} onChange={e => setBudget(tidy(e.target.value))} /> XLM</label>
    </div>
    <table><thead><tr><th scope="col">Model</th><th scope="col">Input</th><th scope="col">Output</th><th scope="col">You get about</th></tr></thead>
      <tbody id="rows" ref={body}>{shown.map(m => <tr key={m.name}><td><code>{m.name}</code><small>{m.maker}</small></td><Was was={m.wasIn} is={m.input} /><Was was={m.wasOut} is={m.output} /><td>{dollars ? short(tokensFor(Number(budget) * dollars, m)) : '–'}</td></tr>)}</tbody></table>
    {shown.length < list.length && <button className="pill plain small" id="more" onClick={() => setAll(true)}>Show all {list.length} models</button>}
    {!list.length && <p className="note">No model with that name.</p>}
  </section>
}
/** How many rows fit, so the section stays one screen tall. It draws all of them, measures, and cuts before anyone sees it. */
function useFit(section, body, count, changes) {
  const [fit, setFit] = useState(Infinity), [size, setSize] = useState('')
  useEffect(() => {
    let width = innerWidth, tall = innerHeight
    const look = () => { if (innerWidth !== width || Math.abs(innerHeight - tall) > 90) { width = innerWidth; tall = innerHeight; setSize(width + 'x' + tall) } } // ignores a phone's address bar
    document.fonts.ready.then(() => setSize('fonts')); addEventListener('resize', look)
    return () => removeEventListener('resize', look)
  }, [])
  useLayoutEffect(() => setFit(Infinity), [...changes, size])
  useLayoutEffect(() => {
    if (fit !== Infinity) return
    const BUTTON = 56, rows = [...body.current.children]
    let over = section.current.offsetHeight - innerHeight - 1, n = count
    if (over > 0) for (over += BUTTON; n > 3 && over > 0;) over -= rows[--n].offsetHeight
    if (n < count) setFit(n)
  }, [fit, ...changes, size])
  return fit
}
