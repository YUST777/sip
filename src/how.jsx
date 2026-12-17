// How it works, played out once: money goes from a wallet into escrow (the lock), a key comes out, and each answer is paid from the lock.
import { useEffect, useRef, useState } from 'react'
import { OFFERED, cost } from './prices.js'
import { PixelKey, still, useSteps, useXlm } from './ui.jsx'

// Moments: 1 money in, 2 the key flies, 3 it lands, 4 question, 5 answer, 6 question, 7 answer, 8 money back
const STEPS = [
  [1, 'Put money in', 'Your XLM goes from your wallet into escrow.'],
  [2, 'Get a key', 'You choose the most it can spend.'],
  [4, 'Chat with AI', 'Each answer takes a little from escrow.'],
  [8, 'Take the rest', 'Turn off the key. About 7 minutes later, the rest is yours.'],
]
const WAIT = [500, 1900, 1500, 800, 1000, 1700, 1000, 2600] // how long each moment lasts before the next one
const TALK = [['Plan a day in Cairo', 'Pyramids early, then the museum.', 900, 500], ['Make it cheaper', 'Take the metro, eat koshari.', 1500, 820]]
const EXAMPLE = 'sip_example_4f2a91c7', IN = 10, WIDE = 12, CELLS = WIDE * 7
const BITS = ['#5fb0ee', '#1e7fd0', '#145f9f']

const WALLET = ['.ddddddddddd...', 'dddddddddddddd.', 'bbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbb', 'bbbbbbbbbbkkkkk', 'bbbbbbbbbbkwwkk', 'bbbbbbbbbbkwwkk', 'bbbbbbbbbbkkkkk', 'bbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbb', '.bbbbbbbbbbbbb.']
const INKS = { d: '#145f9f', b: '#1e7fd0', k: '#04202e', w: '#8cc4f0' }
const Wallet = () => <svg viewBox="0 0 15 11" aria-hidden="true">{WALLET.flatMap((row, y) => [...row].map((c, x) => INKS[c] && <rect key={x + '.' + y} x={x} y={y} width="1.02" height="1.02" fill={INKS[c]} />))}</svg>
const Lock = ({ full, used }) => <svg viewBox="0 0 16 18" aria-hidden="true">
  <path className="shackle" d="M5 0h6v1h1v1h1v7h-2V3h-1V2H6v1H5v6H3V2h1V1h1z" />
  <path fill="#04202e" d="M1 7h14v1h1v9h-1v1H1v-1H0V8h1z" /><path fill="#123a4f" d="M2 9h12v7H2z" />
  {Array.from({ length: CELLS }, (_, i) => <rect key={i} className={'cell' + (!full ? '' : i >= CELLS - used ? ' half' : ' in')} x={2.07 + i % WIDE} y={15.07 - Math.floor(i / WIDE)} width=".86" height=".86" fill={BITS[(i * 7 + (i / WIDE | 0) * 5) % 11 % 2]} style={{ '--i': i }} />)}
</svg>

/** Throws squares, or the key, from one thing to another. */
function toss(air, from, to, what, count, ms) {
  const box = air.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), middle = r => [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top]
  const [ax, ay] = middle(a), [bx, by] = middle(b), spread = () => (Math.random() - .5) * 46
  for (let i = 0; i < count; i++) {
    const bit = what ? what.cloneNode(true) : document.createElement('i'), dx = what ? 0 : spread(), dy = what ? 0 : spread(), size = what ? 'scale(1.9)' : ''
    if (!what) bit.style.background = BITS[i % 3]
    bit.classList.add('bit'); air.append(bit)
    const at = (x, y, more = '') => `translate(${x}px, ${y}px) translate(-50%, -50%) ${more}`
    bit.animate([
      { transform: at(ax, ay, 'scale(.3)'), opacity: 0 },
      { transform: at(ax + dx, ay + dy, size), opacity: 1, offset: .22 },
      { transform: at((ax + bx) / 2 + dx, Math.min(ay, by) - 50 + dy, size), opacity: 1, offset: .58 },
      { transform: at(bx, by, what ? '' : 'scale(.8)'), opacity: 1 },
    ], { duration: ms, delay: i * 34, easing: 'cubic-bezier(.45, 0, .25, 1)', fill: 'backwards' }).finished.then(() => bit.remove(), () => {})
  }
}

export function How() {
  const stage = useRef(), air = useRef(), wallet = useRef(), lock = useRef(), key = useRef(), chat = useRef()
  const seen = useSteps(stage, [0]), [at, go] = useState(0), { data: dollars } = useXlm()
  useEffect(() => { if (seen) go(still ? 7 : 1) }, [seen])
  useEffect(() => {
    if (!at || still) return
    if (at === 1) toss(air.current, wallet.current, lock.current, null, 22, 1000)
    if (at === 2) toss(air.current, lock.current, key.current, key.current.firstChild, 1, 1500)
    if (at === 5 || at === 7) toss(air.current, lock.current, chat.current, null, 4, 800)
    if (at === 8) toss(air.current, lock.current, wallet.current, null, 22, 1000)
    const next = at < 8 && setTimeout(() => go(at + 1), WAIT[at])
    return () => { clearTimeout(next); air.current?.replaceChildren() }
  }, [at])
  const paid = TALK.map(([, , read, written]) => cost(OFFERED[0], read, written) / (dollars || .2))
  const used = (at >= 5 ? paid[0] : 0) + (at >= 7 ? paid[1] : 0), full = at >= 1 && at < 8, now = STEPS.findLastIndex(([from]) => at >= from)
  const on = n => at >= n ? 'on' : ''
  return <section className="tint" id="how"><div className="wrap">
    <div className="head"><h2>How it works</h2><p>Your XLM waits in escrow: a contract on Stellar, not our pocket.</p></div>
    <div className={'play' + (full ? ' shut' : '')} ref={stage}>
      <div className="place"><div className="art" ref={wallet}><Wallet /></div><b>{(at === 8 ? 100 - used : full ? 100 - IN : 100).toFixed(at === 8 ? 4 : 0)} XLM</b><span>Your wallet</span></div>
      <div className="place safe"><div className="art" ref={lock}><Lock full={full} used={at >= 7 ? 2 : at >= 5 ? 1 : 0} /></div><b>{full ? (IN - used).toFixed(used ? 4 : 0) : 0} XLM</b><span>Escrow</span></div>
      <div className="app" ref={chat}>
        <p className={'field' + (at >= 3 && at < 8 ? ' full' : '')}><span>{at === 8 ? 'This key is off' : at >= 3 ? 'Your key' : 'No key yet'}</span><span className="held-key" ref={key} style={{ opacity: at >= 3 && at < 8 ? 1 : 0 }}><PixelKey id={EXAMPLE} /></span></p>
        {TALK.map(([ask, answer, read, written], i) => [
          <p key={ask} className={'mine ' + on(4 + i * 2)} data-on>{ask}</p>,
          <p key={answer} className={'reply ' + on(5 + i * 2)} data-on>{answer}<small>{(read + written).toLocaleString('en')} tokens, {paid[i].toFixed(4)} XLM</small></p>,
        ])}
      </div>
      <div className="air" ref={air} aria-hidden="true" />
    </div>
    <ol className="steps">{STEPS.map(([from, title, text], i) => <li key={title}><button type="button" aria-current={i === now ? 'step' : undefined} onClick={() => go(from)}><h3>{title}</h3><p>{text}</p></button></li>)}</ol>
  </div></section>
}
