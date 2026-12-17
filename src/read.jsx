// The pages to read: /proof, which your browser checks itself, and /docs, which shows the Markdown files in public/docs.
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { marked } from 'marked'
import { CONTRACT, wasm } from './chain.js'
import { Copy, Logo } from './ui.jsx'
import './read.css'

const REPO = 'https://github.com/YUST777/sip', EXPERT = 'https://stellar.expert/explorer/testnet/'
const Top = () => <header className="nav"><Logo /><nav><Link to="/docs">Docs</Link><Link to="/proof">Proof</Link><a href={REPO}>GitHub</a></nav><Link className="pill small" to="/app">Open Sip</Link></header>
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r }

// ---------- /proof ----------
const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('')
async function sameCode() {
  const [onStellar, onGitHub] = await Promise.all([wasm().then(sha), get('https://raw.githubusercontent.com/YUST777/sip/main/contract/sip.wasm').then(r => r.arrayBuffer()).then(sha)])
  return { good: onStellar === onGitHub, text: onStellar === onGitHub ? `Both have the fingerprint ${onStellar.slice(0, 8)}…${onStellar.slice(-8)}` : 'They are different right now.' }
}
/** Did this transaction work, and did it move what we say: an amount, an asset, from whom and to whom. */
async function moved(hash, amount, asset, from, to) {
  const { _embedded: { records } } = await (await get(`https://horizon-testnet.stellar.org/transactions/${hash}/operations`)).json()
  const good = records.some(o => o.transaction_successful && o.asset_balance_changes?.some(c => c.amount === amount && (c.asset_code ?? 'XLM') === asset && c.from === from && c.to === to))
  return { good, text: good ? `${Number(amount)} ${asset}, ${new Date(records[0].created_at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Stellar says something else.' }
}
async function tests() {
  const run = (await (await get('https://api.github.com/repos/YUST777/sip/actions/workflows/test.yml/runs?branch=main&status=completed&per_page=1')).json()).workflow_runs[0]
  return { good: run.conclusion === 'success', text: `${run.conclusion === 'success' ? 'Passed' : 'Failed'} on ${run.head_sha.slice(0, 7)}, ${new Date(run.updated_at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}`, href: run.html_url }
}
const SERVER = 'GBDZNAR4YOBO4HNDIV35NH42CWLDV4FA5WJDO6MHFYLN3CJHKZKXP2GD', SHOP = 'GBZKJLOLTOSKD2T2VFPNTBXPA7ZYBBLQS3EE464WJRPZSXCMC5PIFWLL'
const CHECKS = [
  ['The contract on Stellar is the code on GitHub', sameCode, EXPERT + 'contract/' + CONTRACT],
  ['A key paid for AI', () => moved('4a7d48aab6e4dfbcbfbb4ce79cb403abbea37dbcb832897c9b768da8c0979bc6', '0.0044007', 'XLM', CONTRACT, SERVER), EXPERT + 'tx/4a7d48aab6e4dfbcbfbb4ce79cb403abbea37dbcb832897c9b768da8c0979bc6'],
  ['Sip bought weather data for an agent with x402', () => moved('1902d8f7aad611915ce1db0345a86af37fc7506b2dca8faffe6ecf8a2071ea37', '0.0100000', 'USDC', SERVER, SHOP), EXPERT + 'tx/1902d8f7aad611915ce1db0345a86af37fc7506b2dca8faffe6ecf8a2071ea37'],
  ['The agent’s key paid Sip back in XLM', () => moved('977d0f7b3ca42d9527cf1bf74c3a227c11f3c7435e62abb0b1c1a39202126568', '0.0925542', 'XLM', CONTRACT, SERVER), EXPERT + 'tx/977d0f7b3ca42d9527cf1bf74c3a227c11f3c7435e62abb0b1c1a39202126568'],
  ['GitHub ran all of Sip on testnet', tests, REPO + '/actions/workflows/test.yml'],
]
function Check({ title, run, href }) {
  const { data, isError } = useQuery({ queryKey: ['check', title], queryFn: run, staleTime: Infinity, retry: 1 })
  const state = data ? data.good ? 'good' : 'bad' : isError ? 'unknown' : 'busy'
  return <li><a href={data?.href ?? href} target="_blank" rel="noreferrer">
    <svg className={'mark ' + state} viewBox="0 0 9 9" aria-hidden="true">{state === 'good' ? <path d="M7 1h1v2H7v1H6v1H5v1H4v1H3V6H2V5H1V4h2v1h1V4h1V3h1V2h1z" /> : state === 'bad' ? <path d="M1 1h2v1h1v1h1V2h1V1h2v2H7v1H6v1h1v1h1v2H6V7H5V6H4v1H3v1H1V6h1V5h1V4H2V3H1z" /> : <path d="M1 4h1v1H1zM4 4h1v1H4zM7 4h1v1H7z" />}</svg>
    <span><b>{title}</b><small>{data?.text ?? (isError ? 'Couldn’t check it from here. Open it instead.' : 'Checking…')}</small></span></a></li>
}
export const Proof = () => <><Top /><main className="read proof">
  <h1>Proof</h1><p className="lead">Your browser checks each line now, with Stellar and GitHub. Not with us.</p>
  <ol>{CHECKS.map(([title, run, href]) => <Check key={title} title={title} run={run} href={href} />)}</ol>
  <h2>Run it yourself</h2><p>One command makes new test wallets, its own contract and real testnet payments. No account, no AI key. The answers in it come from a practice AI.</p>
  <p className="under"><Copy className="pill" text="git clone https://github.com/YUST777/sip && cd sip && npm install && npm run demo">Copy the command</Copy><Link className="pill plain" to="/docs">Read the docs</Link></p>
  <h2>What this doesn’t prove</h2>
  <ul><li>That our server counts tokens right. The contract only stops it at your key’s limit.</li><li>Anything about real money. All of this is on the test network.</li><li>That other people use Sip. These transactions are from our own tests.</li></ul>
</main></>

// ---------- /docs ----------
const PAGES = [['start', 'Start'], ['agents', 'For agents'], ['cli', 'Command line'], ['api', 'API'], ['contract', 'Contract'], ['trust', 'Safety and limits'], ['server', 'Your own server']]
export function Docs() {
  const { page = 'start' } = useParams({ strict: false }), known = PAGES.some(([id]) => id === page)
  const { data, isError } = useQuery({ queryKey: ['docs', page], queryFn: () => get(`/docs/${page}.md`).then(r => r.text()), enabled: known, staleTime: Infinity })
  return <><Top /><main className="read docs">
    <nav aria-label="Docs">{PAGES.map(([id, name]) => <Link key={id} to="/docs/$page" params={{ page: id }} aria-current={id === page ? 'page' : undefined}>{name}</Link>)}</nav>
    {/* These are our own files, so their HTML is safe. */}
    {data ? <article key={page}><div dangerouslySetInnerHTML={{ __html: marked.parse(data) }} /><p className="under"><Copy text={data}>Copy as Markdown</Copy><a className="pill plain small" href={`/docs/${page}.md`}>Open the .md</a></p></article>
      : <article><p>{!known ? 'There is no page like that.' : isError ? 'Couldn’t load this page.' : ''}</p></article>}
  </main></>
}
