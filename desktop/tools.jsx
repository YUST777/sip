// What the agent did, one line each, and the cards where it asks first.
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { both } from '../src/prices.js'
import { Drop } from '../src/ui.jsx'
import { pictureIn, readDiff, readUrl } from './chats.js'
import { dirOf } from './direction.js'
import './parts.css'

const short = (path = '', folder) => { const p = path.startsWith('/') || /^\w:/.test(path) ? path : '/' + path; return p.startsWith(folder) ? p.slice(folder.length + 1) || '.' : path }
const patched = text => [...(text ?? '').matchAll(/^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm)].map(m => m[1])
const PAY = 'sip_sip_pay_api'
/** What one XLM costs in dollars now, or null. */
export const Rate = createContext(null)

/** [what it did, to what] */
function words({ toolName: tool, input, output }, live, folder) {
  const i = input ?? {}, now = live, file = short(i.filePath ?? i.path, folder)
  switch (tool) {
    case 'read': return ['Read', file]
    case 'write': return [now ? 'Writing' : 'Wrote', file]
    case 'edit': return [now ? 'Editing' : 'Edited', file]
    case 'apply_patch': return [now ? 'Editing' : 'Edited', patched(i.patchText).map(p => short(p, folder)).join(', ')]
    case 'bash': return [now ? 'Running' : 'Ran', i.command]
    case 'grep': case 'glob': return ['Searched', i.pattern]
    case 'list': return ['Listed', file]
    case 'webfetch': return ['Opened', i.url]
    case 'task': return ['Helper', i.description]
    case 'todowrite': return ['Plan']
    case 'question': return ['Asked you', i.questions?.[0]?.header]
    case PAY: { const { place, asks } = readUrl(i.url); return [now ? 'Calling' : /^Paid/.test(output?.text) ? 'Paid' : 'Called', [place, ...asks.map(a => a[1])].join('  ·  ')] }
    case 'sip_sip_ask_ai': return [now ? 'Asking' : 'Asked', i.model ?? 'another AI']
    case 'sip_sip_balance': return ['Checked the balance']
    default: return [tool.replace(/_/g, ' ')]
  }
}

export function Diff({ text }) {
  const lines = readDiff(text)
  return <div className="diff">{lines.slice(0, 400).map((l, i) => <code key={i} className={l.kind}>{l.text || ' '}</code>)}{lines.length > 400 && <code className="gap">{lines.length - 400} more lines</code>}</div>
}

export function Tool({ part, folder }) {
  const { toolName: tool, input, state, output } = part, failed = state === 'output-error', live = !failed && (state !== 'output-available' || !!part.preliminary)
  const [did, what] = words(part, live, folder), diff = output?.diff, lines = diff ? readDiff(diff) : [], rate = useContext(Rate), [broken, setBroken] = useState(false)
  const price = tool === PAY && /^Paid ([\d.]+) XLM/.exec(output?.text ?? '')?.[1]
  if (tool === 'todowrite' && input?.todos) return <ul className="todos">{input.todos.map((t, i) => <li key={i} className={t.status} dir={dirOf(t.content)}>{t.content}</li>)}</ul>
  const out = failed ? part.errorText : output?.text, picture = price && pictureIn(out)
  return <><details className={'tool' + (live ? ' live' : '') + (failed ? ' failed' : '') + (price ? ' paid' : '')} open={lines.length > 0 && lines.length <= 30 || undefined}>
    <summary><i className="dot" /><b>{failed ? 'Didn’t work' : did}</b><code>{what}</code>{lines.length > 0 && <span><ins>+{lines.filter(l => l.kind === 'add').length}</ins> <del>−{lines.filter(l => l.kind === 'del').length}</del></span>}{price && <span>{both(Number(price), rate)}</span>}</summary>
    {diff ? <Diff text={diff} /> : out ? <pre>{out.length > 8000 ? out.slice(0, 8000) + '\n…' : out}</pre> : null}
  </details>
    {picture && !broken && <a className="bought" href={picture} target="_blank" title="Open the picture"><img src={picture} alt="The picture it bought" loading="lazy" onError={() => setBroken(true)} /></a>}</>
}

export const seconds = ms => { const s = Math.floor(ms / 1000); return s < 60 ? s + 's' : `${Math.floor(s / 60)}m ${s % 60}s` }
const WORDS = ['Sipping', 'Pouring', 'Stirring', 'Brewing', 'Bubbling', 'Dripping']
export function Working({ from, trouble, hint = ', Esc to stop' }) {
  const [start] = useState(() => from ?? Date.now()), [now, setNow] = useState(Date.now) // after a reload it counts from the reload
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const ms = Math.max(0, now - start)
  return <p className="working"><Drop /><b>{trouble ? 'Trying again: ' + trouble : WORDS[(Math.floor(start / 1000) + Math.floor(ms / 10_000)) % WORDS.length] + '…'}</b><span>{seconds(ms)}{hint}</span></p>
}

// ---------- It asks first ----------
export function Ask({ ask, input = {}, folder, allow, answer }) {
  return ask.questions ? <Questions ask={ask} answer={answer} /> : <Permission ask={ask} input={input} folder={folder} allow={allow} />
}
function Permission({ ask, input, folder, allow }) {
  const { permission, metadata, patterns, always, id } = ask, yes = useRef(), [done, setDone] = useState(false), pay = permission === PAY, rate = useContext(Rate)
  useEffect(() => { if (!pay && !document.activeElement?.value) yes.current.focus() }, []) // never put money one Enter away, or steal the keys while someone types
  const say = reply => { setDone(true); allow(id, reply).finally(() => setDone(false)) }
  const [title, body] = pay ? ['Pay this API?', <><Api url={input.url} body={input.body} /><p>It can cost up to <b>{both(input.max_xlm ?? 1, rate, 2)}</b>.</p></>]
    : permission === 'edit' ? [`Change ${patterns.map(p => short(p, folder)).join(', ')}?`, <Diff text={metadata.diff} />]
      : permission === 'bash' ? ['Run this?', <pre>{input.command ?? patterns.join('\n')}</pre>]
        : permission === 'webfetch' ? ['Open this page?', <pre>{patterns.join('\n')}</pre>]
          : permission === 'external_directory' ? ['Go outside this folder?', <pre>{patterns.join('\n')}</pre>] : [`Use ${permission.replace(/_/g, ' ')}?`, <pre>{patterns.join('\n')}</pre>]
  return <div className={'ask' + (pay ? ' money-ask' : '')} role="group" aria-label={title}>
    <h3>{title}</h3>{body}
    <p className="under"><button ref={yes} className="pill small" disabled={done} onClick={() => say('once')}>{pay ? 'Pay' : 'Yes'}</button>{!pay && always?.length > 0 && <button className="pill plain small" disabled={done} onClick={() => say('always')}>{always.includes('*') ? 'Always yes' : `Always yes to ${always.join(', ')}`}</button>}<button className="pill plain small" disabled={done} onClick={() => say('reject')}>No</button></p>
  </div>
}
/** Where the money goes, and what it asks for, in words instead of %20. */
function Api({ url, body }) {
  if (!url) return <pre>It didn’t say which one.</pre>
  const { place, asks } = readUrl(url)
  return <div className="api" title={url}>
    <b>{place}</b>
    {asks.map(([name, value], i) => <p key={i} dir={dirOf(value)}><span>{name}</span>{value}</p>)}
    {body && <pre>{body}</pre>}
  </div>
}
function Questions({ ask, answer }) {
  const [picks, setPicks] = useState(ask.questions.map(() => [])), [own, setOwn] = useState(ask.questions.map(() => ''))
  const put = (list, i, v) => list.map((x, k) => k === i ? v : x), all = picks.map((p, i) => own[i].trim() ? [...p, own[i].trim()] : p)
  return <form className="ask" onSubmit={e => { e.preventDefault(); answer(ask.id, all) }}>
    {ask.questions.map((q, i) => <div key={i} dir={dirOf(q.question)}><h3>{q.question}</h3>
      <div className="chips">{q.options.map(o => <button key={o.label} type="button" dir={dirOf(o.label)} title={o.description} aria-pressed={picks[i].includes(o.label)} onClick={() => setPicks(put(picks, i, picks[i].includes(o.label) ? picks[i].filter(x => x !== o.label) : q.multiple ? [...picks[i], o.label] : [o.label]))}>{o.label}</button>)}</div>
      {q.custom !== false && <input className="text" dir={dirOf(own[i])} aria-label="Your own answer" placeholder="Or write your own" value={own[i]} onChange={e => setOwn(put(own, i, e.target.value))} />}
    </div>)}
    <p className="under"><button className="pill small" disabled={all.some(a => !a.length)}>Answer</button><button type="button" className="pill plain small" onClick={() => answer(ask.id, null)}>Skip</button></p>
  </form>
}
