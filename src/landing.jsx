import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { me } from './account.js'
import { claudeSetup, openCodeSetup } from './api.js'
import { Coin } from './coin.jsx'
import { Demo } from './demo.jsx'
import { How } from './how.jsx'
import { tidy } from './money.js'
import { OFFERED, price, short, tokensFor } from './prices.js'
import { sky } from './sky.js'
import { Canvas, Copy, Logo, Motion, drift, still, useSteps, useXlm } from './ui.jsx'
import { word } from './word.js'

const REPO = 'https://github.com/YUST777/sip', EXPERT = 'https://stellar.expert/explorer/testnet/', TX = EXPERT + 'tx/', CONTRACT_PAGE = EXPERT + 'contract/CDXQHUETRFZOBWRXBBSKKHWIY2J3MFD45FLIMJVNMZ4IUKIRVXJ6E656'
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
    <How /><Live /><Agents /><Download /><Pricing />
    <footer className="last">
      <div className="foot">
        <div><h2>Start with 10 XLM.</h2><GetKey plain /></div>
        <nav aria-label="Footer"><a href="#how">How it works</a><a href="#contract">The contract</a><a href="#mcp">For agents</a><a href="#app">The app</a><a href="#pricing">Pricing</a><Link to="/docs">Docs</Link><Link to="/proof">Proof</Link><a href={REPO}>GitHub</a>{!still && <Motion />}</nav>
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
  <div className="head"><div><h2>Code with sip.code</h2><p>It asks before it pays. Try it here, or download it.</p></div>
    <ul className="systems">{[['Linux', TUX, 'sip-linux.AppImage'], ['Windows', PANES, 'sip-windows.exe']].map(([name, rows, file]) => <li key={name}><a href={`${REPO}/releases/latest/download/${file}`}><Pixels rows={rows} /><span><b>{name}</b>Download</span></a></li>)}</ul></div>
  <Demo />
</section>

// ---------- The contract, live ----------
const DID = { deposited: 'Money in', withdrawn: 'Money out', key_set: 'Key limit set', charged: 'Paid by a key' }
const told = e => e.read ? `Paid for ${(Number(e.read) + Number(e.written)).toLocaleString('en')} tokens` : e.what === 'key_set' && !e.limit ? 'Key turned off' : DID[e.what] ?? e.what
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
      <i className={e.what} aria-hidden="true" /><span><b>{told(e)}</b><small>{ago(e.at)} · {e.hash.slice(0, 6)}…{e.hash.slice(-4)}</small></span><strong>{some(e.amount ?? e.limit)} XLM</strong></a></li>)}
      {!data?.events.length && <li className="quiet">{isError ? 'Can’t reach Stellar right now.' : data ? 'Nothing in the last two days.' : 'Asking Stellar…'}</li>}</ol>
  </section>
}

// ---------- Agents ----------
const BOUGHT = [['Asked another AI', .2], ['Translated 40 pages', 1.5], ['A picture of a cat on the moon', .1]]
function Agents() {
  const list = useRef(), step = useSteps(list, [0, 350, 650, 350, 650, 350, 650]) // a row, then its price, and again
  const left = BOUGHT.reduce((sum, [, n], i) => step > i * 2 + 1 ? sum - n : sum, 20)
  return <section className="blue" id="mcp"><div className="wrap split">
    <div className="head"><h2>Let your agent pay.<br />You set the limit.</h2><p>Add Sip as an MCP server. Your agent can then ask other AIs, and pay APIs that charge with x402.</p>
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

// ---------- Pricing ----------
function Pricing() {
  const [budget, setBudget] = useState('50'), { data: dollars, isError } = useXlm()
  return <section className="wrap" id="pricing">
    <div className="head"><div><h2>Pricing</h2><p>Per million tokens. {dollars ? `1 XLM is $${dollars.toFixed(3)} now.` : isError ? 'Can’t get the XLM price right now.' : ''}</p></div>
      <label className="budget">With <input id="budget" inputMode="decimal" maxLength="7" value={budget} onChange={e => setBudget(tidy(e.target.value))} /> XLM</label></div>
    <table><thead><tr><th scope="col">Model</th><th scope="col">Input</th><th scope="col">Output</th><th scope="col">You get about</th></tr></thead>
      <tbody id="rows">{OFFERED.map(m => <tr key={m.name}><td><code>{m.name}</code><small>{m.maker}</small></td><td>{price(m.input)}</td><td>{price(m.output)}</td><td>{dollars ? short(tokensFor(Number(budget) * dollars, m)) : '–'}</td></tr>)}</tbody></table>
  </section>
}
