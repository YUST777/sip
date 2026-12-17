import { memo, useContext, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Chat as Talk, useChat } from '@ai-sdk/react'
import { Streamdown, defaultRehypePlugins } from 'streamdown'
import { OFFERED, both } from '../src/prices.js'
import { Icon, Side, useSide } from '../src/side.jsx'
import { sky } from '../src/sky.js'
import { Canvas, Copy, drift } from '../src/ui.jsx'
import { EMPTY, reduce, rootOf } from './chats.js'
import { dirOf, direction } from './direction.js'
import { toMessages, transport } from './talk.js'
import { Ask, Rate, Tool, Working, seconds } from './tools.jsx'
import '../src/style.css'
import '../src/app.css'
import './app.css'

const run = async (name, ...input) => { const { ok, error } = await window.sip.do(name, ...input); if (error) throw new Error(error); return ok }
const nameOf = path => path.split(/[\\/]/).filter(Boolean).pop() ?? path
let SITE = '' // the dashboard, main.js knows which one
const MODES = { ask: 'Ask first', auto: 'Edit freely', plan: 'Only plan' }
/** One SDK chat for each chat that was opened. They keep going while you look at another one. */
const talks = new Map(), wires = transport(run, window.sip.on)
const talkOf = (id, messages) => { if (!talks.has(id)) talks.set(id, new Talk({ id, messages, transport: wires })); return talks.get(id) }
const since = new Map() // when each chat's answer began
const busyWith = talk => talk?.status === 'submitted' || talk?.status === 'streaming'
const useKept = (key, first) => { const [v, set] = useState(() => localStorage.getItem(key) ?? first); return [v, x => { localStorage.setItem(key, x); set(x) }] }

function App() {
  const [key, setKey] = useState(null), [oops, setOops] = useState('')
  const hello = () => { setOops(''); run('hello').then(h => { SITE = h.site; setKey(h) }).catch(e => { setOops(e.message); setKey({ broken: true }) }) }
  useEffect(hello, [])
  if (!key) return <Cover title="Starting." />
  if (key.broken) return <Cover title="Sip can’t start."><p className="lead">{oops}</p><p className="actions"><button className="pill" onClick={hello}>Try again</button></p></Cover>
  return key.key ? <Desk first={key.folders} onLeave={() => run('forgetKey').then(hello)} /> : <Welcome onDone={hello} />
}
const Cover = ({ title, children }) => <div className="hero cover"><Canvas aria-hidden="true" draw={c => sky(c, .62, drift)} /><h1>{title}</h1>{children}</div>

function Welcome({ onDone }) {
  const [code, setCode] = useState(''), [paste, setPaste] = useState(false), [text, setText] = useState(''), [busy, setBusy] = useState(false), [oops, setOops] = useState('')
  const attempt = async job => { setBusy(true); setOops(''); try { if (await job()) return onDone() } catch (e) { setOops(e.message) } setCode(''); setBusy(false) }
  const google = () => attempt(async () => { setCode(await run('signIn')); return run('signedIn') })
  const key = e => { e.preventDefault(); attempt(async () => { await run('setKey', text.trim()); return true }) }
  if (code) return <Cover title="Finish in your browser.">
    <p className="lead">It should show this code.</p>
    <p className="code">{code}</p>
    <p className="links"><button className="quiet" onClick={() => run('openAgain')}>Open it again</button><button className="quiet" onClick={() => run('stopSignIn')}>Cancel</button></p>
  </Cover>
  return <Cover title={paste ? 'Paste your key.' : 'Sign in.'}>
    <p className="lead">{paste ? 'It pays for the AI, and never goes over its limit.' : 'Your wallet pays for the AI, up to a limit you pick.'}</p>
    {paste ? <form className="keyform" onSubmit={key}><input type="password" aria-label="Sip key" placeholder="sip_…" autoComplete="off" spellCheck="false" autoFocus value={text} onChange={e => setText(e.target.value)} /><button className="pill" disabled={busy || !text.trim()}>{busy ? 'Checking…' : 'Start'}</button></form>
      : <p className="actions"><button className="pill" disabled={busy} onClick={google}>{busy ? 'Opening your browser…' : 'Continue with Google'}</button></p>}
    <p className="oops" role="alert">{oops}</p>
    <p className="links"><button className="quiet" disabled={busy} onClick={() => { setPaste(!paste); setOops('') }}>{paste ? 'Sign in with Google' : 'I have a key'}</button></p>
  </Cover>
}

function Desk({ first, onLeave }) {
  const [state, dispatch] = useReducer(reduce, EMPTY), [folders, setFolders] = useState(first), [wide, toggle] = useSide()
  const [here, setHere] = useState({ folder: first[0], chat: null }), [money, setMoney] = useState(null), [costs, setCosts] = useState({}), [down, setDown] = useState(false), [oops, setOops] = useState(''), [ready, setReady] = useState({})
  const open = useRef(here), before = useRef({}); open.current = here
  const tried = job => job.catch(e => setOops(e.message))
  const count = () => run('balance').then(m => { setMoney({ ...m, ok: true }); return m }).catch(e => { setMoney({ problem: e.message }); return null })
  const load = folder => tried(run('chats', folder).then(list => dispatch({ type: 'chats', folder, list })))
  const read = (folder, chat) => tried(run('messages', folder, chat).then(list => { if (!busyWith(talks.get(chat))) talkOf(chat).messages = toMessages(list); setReady(r => ({ ...r, [chat]: true })) }))

  useEffect(() => {
    const off = window.sip.on(e => {
      if (e.type === 'session.deleted') talks.delete(e.info.id)
      if (e.type === 'engine.ready') { setDown(false); if (open.current.chat) read(open.current.folder, open.current.chat) } // catch up on what we missed
      if (e.type === 'engine.stopped') setDown(true)
      if (e.type === 'session.status' && e.status.type === 'idle') { if (open.current.chat === e.sessionID && !busyWith(talks.get(e.sessionID))) read(open.current.folder, e.sessionID); finished(e.sessionID) } // it worked without us listening, after a reload
      dispatch(e)
    })
    count(); folders.forEach(load)
    return off
  }, [])
  async function finished(chat) {
    const took = since.has(chat) ? Date.now() - since.get(chat) : 0; since.delete(chat)
    setCosts(c => ({ ...c, [chat]: { took } }))
    const start = before.current[chat]; delete before.current[chat]
    const now = await count()
    if (start && !start.shared && now) setCosts(c => ({ ...c, [chat]: { took, xlm: now.used - start.used } }))
  }
  async function addFolder() { const path = await run('openFolder'); if (path) { setFolders(f => [path, ...f.filter(x => x !== path)]); setHere({ folder: path, chat: null }); load(path) } }
  function pick(folder, chat) { setOops(''); setHere({ folder, chat }); if (chat && !ready[chat]) read(folder, chat) }
  async function send(text, model, mode) {
    setOops('')
    try {
      const { folder } = here; let { chat } = here
      if (!chat) { chat = (await run('newChat', folder)).id; talkOf(chat); setReady(r => ({ ...r, [chat]: true })); setHere({ folder, chat }) }
      const others = Object.values(before.current), now = await count()
      for (const o of others) o.shared = true // two at once, so nobody can say which one spent it
      if (now) before.current[chat] = { used: now.used, shared: others.length > 0 }
      since.set(chat, Date.now()); setCosts(c => ({ ...c, [chat]: null }))
      talkOf(chat).sendMessage({ text }, { body: { folder, model, mode } }).then(() => { if (talkOf(chat).status === 'error') { delete before.current[chat]; since.delete(chat) } }) // ends with the answer, and keeps its own errors
      return true
    } catch (e) { setOops(e.message); return false }
  }
  const { folder, chat } = here, asks = state.asks.filter(a => rootOf(state.chats, a.sessionID) === chat), waiting = new Set(state.asks.map(a => rootOf(state.chats, a.sessionID)))
  return <Rate value={money?.dollars ?? null}><div className={'shell desk' + (wide ? '' : ' thin')}>
    <Side open={wide} toggle={toggle}>
      <nav aria-label="Start"><button className="row" disabled={!folder} data-tip={wide ? null : 'New chat'} onClick={() => pick(folder, null)}><Icon name="plus" /><span>New chat</span></button><button className="row" data-tip={wide ? null : 'Open a folder'} onClick={() => tried(addFolder())}><Icon name="folder" /><span>Open a folder</span></button></nav>
      <div className="chats">{folders.map(f => <div key={f}>
        <h2 title={f}><button dir="auto" onClick={() => pick(f, null)}>{nameOf(f)}</button></h2>
        {Object.values(state.chats).filter(c => c.directory === f && !c.parentID).sort((a, b) => b.time.updated - a.time.updated).map(c => <div key={c.id} className="chat" aria-current={c.id === chat || undefined}>
          <button dir={dirOf(c.title)} onClick={() => pick(f, c.id)}>{c.title.startsWith('New session') ? 'New chat' : c.title}</button>
          {waiting.has(c.id) ? <i className="dot wants" title="Waiting for you" /> : state.busy[c.id] ? <i className="dot" title="Working" /> : null}
          <button className="bin" aria-label={'Delete ' + c.title} onClick={() => { if (confirm('Delete this chat? You can’t get it back.')) tried(run('remove', f, c.id).then(() => { if (c.id === chat) setHere({ folder: f, chat: null }) })) }}><Icon name="bin" /></button>
        </div>)}
      </div>)}</div>
      <Purse money={money} onLeave={onLeave} />
    </Side>
    <main>
      {down ? <div className="blank"><h1>OpenCode stopped.</h1><button className="pill" onClick={() => tried(run('hello').then(() => folders.forEach(load)))}>Start it again</button></div>
        : !folder ? <div className="blank"><Canvas aria-hidden="true" draw={c => sky(c, .5, drift)} /><h1>Open a project.</h1><button className="pill" onClick={() => tried(addFolder())}>Pick a folder</button></div>
          : <Chat key={chat ?? folder} folder={folder} talk={talkOf(chat ?? 'new')} loading={!!chat && !ready[chat]} state={state.busy[chat]} title={state.chats[chat]?.title} cost={costs[chat]} asks={asks} inputs={state.inputs} oops={oops} send={send}
              stop={() => tried(run('stop', folder, chat))} allow={(id, reply) => tried(run('allow', folder, id, reply))} answer={(id, answers) => tried(run('answer', folder, id, answers))} />}
    </main>
  </div></Rate>
}

function Purse({ money, onLeave }) {
  const left = money?.ok ? Math.ceil(Math.min(1, money.left / money.limit) * 12) : 0
  return <div className="purse">
    {money?.problem ? <p className="oops">{money.problem}</p> : <a href={SITE} target="_blank" title="Open your dashboard"><b>{!money ? '–' : money.dollars ? (money.left * money.dollars).toFixed(2) : money.left.toFixed(2)}</b> {money?.dollars ? `USDC (${money.left.toFixed(2)} XLM)` : 'XLM left'}<span className="cells" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < left ? 'on' : ''} />)}</span></a>}
    <button id="leave" aria-label="Remove the key" data-tip="Remove key" onClick={() => { if (confirm('Remove the key from this computer?')) onLeave() }}><Icon name="leave" /></button>
  </div>
}

function Chat({ folder, talk, loading, state, title, cost, asks, inputs, oops, send, stop, allow, answer }) {
  const { messages, status, error } = useChat({ chat: talk }), rate = useContext(Rate), busy = state ?? (busyWith({ status }) && 'busy'), box = useRef(), low = useRef(true)
  // Stays at the bottom only if you already are there. If you scroll up to read, it leaves you alone.
  useLayoutEffect(() => { if (low.current) box.current.scrollTop = box.current.scrollHeight }, [messages, asks.length, busy])
  useEffect(() => {
    const key = e => { if (e.key === 'Escape' && busy) stop() }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [busy])
  const empty = !loading && !messages.length && !busy
  return <>
    {empty && <Canvas aria-hidden="true" draw={c => sky(c, .55, drift)} />}
    {!empty && <header className="bar-top"><b dir={dirOf(title)}>{title?.startsWith('New session') ? 'New chat' : title}</b><span dir="auto">{nameOf(folder)}</span></header>}
    <div className="talkbox" ref={box} onScroll={e => { const b = e.currentTarget; low.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60 }}>
      {empty ? <div className="blank"><h1>What should we build?</h1><p className="lead">In <bdi>{nameOf(folder)}</bdi></p></div> : <div className="column">
        {messages.map((m, i) => <Message key={m.id} message={m} folder={folder} live={!!busy && i === messages.length - 1} />)}
        {busy && !asks.length && <Working from={since.get(talk.id)} trouble={busy !== 'busy' && busy} />}
        {!busy && cost?.took > 0 && <p className="cost">Worked for {seconds(cost.took)}{cost.xlm > 0 && ', ' + both(cost.xlm, rate)}</p>}
      </div>}
    </div>
    <div className="column low">
      {asks[0] && <Ask key={asks[0].id} ask={asks[0]} input={inputs[asks[0].tool?.callID]} folder={folder} allow={allow} answer={answer} />}
      <p className="oops" role="alert">{oops || error?.message}</p>
      <Composer busy={!!busy} send={text => { low.current = true; return send(...text) }} stop={stop} />
    </div>
  </>
}

const LINKS = { strong: 'strong', a: ({ node, ...rest }) => <a {...rest} target="_blank" />, pre: ({ node, children }) => <div className="code"><pre>{children}</pre><Copy className="copy-code" text={children?.props?.children ?? ''}>Copy</Copy></div>, img: ({ alt }) => <span>{alt}</span> }
const MARKDOWN = [...Object.values(defaultRehypePlugins), direction]
const Message = memo(function Message({ message: { role, parts, metadata }, folder, live }) {
  if (role === 'user') { const text = parts.map(p => p.text).join('\n'); return <p className="said" dir={dirOf(text)}>{text}</p> }
  return <>
    {parts.map((p, i) => p.type === 'text' ? p.text.trim() && <Streamdown key={i} className="prose" rehypePlugins={MARKDOWN} components={LINKS} controls={false} isAnimating={live}>{p.text}</Streamdown> : p.type === 'dynamic-tool' ? <Tool key={p.toolCallId} part={p} folder={folder} /> : null)}
    {metadata?.error && <p className={metadata.error === 'Stopped.' ? 'cost' : 'oops'}>{metadata.error}</p>}
  </>
})

function Composer({ busy, send, stop }) {
  const [text, setText] = useState(''), [sending, setSending] = useState(false), [model, setModel] = useKept('sip.model', OFFERED[0].name), [mode, setMode] = useKept('sip.mode', 'ask')
  async function go(e) {
    e?.preventDefault(); if (busy || sending || !text.trim()) return
    const was = text; setText(''); setSending(true)
    if (!await send([was.trim(), OFFERED.some(m => m.name === model) ? model : OFFERED[0].name, mode])) setText(was)
    setSending(false)
  }
  function key(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) go(e)
    if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); const all = Object.keys(MODES); setMode(all[(all.indexOf(mode) + 1) % all.length]) }
  }
  return <form className="composer" onSubmit={go}>
    <textarea dir={dirOf(text)} aria-label="Message" placeholder="Ask for a change, or ask a question" rows={1} autoFocus value={text} onChange={e => setText(e.target.value)} onKeyDown={key} />
    <div>
      <select aria-label="Mode" title="Shift+Tab" value={mode} onChange={e => setMode(e.target.value)}>{Object.entries(MODES).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>
      <select aria-label="Model" value={model} onChange={e => setModel(e.target.value)}>{OFFERED.map(m => <option key={m.name}>{m.name}</option>)}</select>
      {busy ? <button type="button" className="go" aria-label="Stop" title="Stop (Esc)" onClick={stop}><Icon name="stop" /></button> : <button className="go" aria-label="Send" disabled={!text.trim() || sending}><Icon name="up" /></button>}
    </div>
  </form>
}

createRoot(document.getElementById('root')).render(<App />)
