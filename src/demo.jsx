// The desktop app's own pieces, playing a short story in the page: the AI builds a phone app, then asks to buy a photo for it.
// It stops there and waits for a click. Nothing is paid.
import { useEffect, useRef, useState } from 'react'
import { Ask, Rate, Tool, Working, seconds } from '../desktop/tools.jsx'
import { both } from './prices.js'
import { Icon } from './side.jsx'
import { Drop, still, useSteps, useXlm } from './ui.jsx'

const SAID = 'Make me a pasta recipe app for my phone.'
const ASK = { id: 'demo', permission: 'sip_sip_pay_api', patterns: [], metadata: {} }, CALL = { url: 'https://photos.example/new', body: 'A bowl of pasta, from above', max_xlm: 1 }
const AI = .0214, PHOTO = .34, START = 14.2
const CODE = ['export default () => <Screen>', '  <Photo src="pasta.png" />', '  <Title>Tomato pasta</Title>', '  <Steps of={recipe} />', '</Screen>']
const tool = (toolName, input, output) => ({ toolCallId: toolName, toolName, input, output, state: output ? 'output-available' : 'input-available' })
const WROTE = tool('write', { filePath: 'App.jsx' }, { text: 'Done', diff: '@@ -0,0 +1,5 @@\n' + CODE.map(l => '+' + l).join('\n') })

/** The photo: a plate, two colors of noodles going round, tomatoes and basil. */
const TOP = { '9.6': 'r', '10.6': 'r', '9.7': 'r', '10.7': 'r', '13.8': 'r', '14.8': 'r', '13.9': 'r', '12.5': 'g', '13.5': 'g', '8.9': 'g', '9.10': 'g', '11.10': 'r', '12.10': 'r' }, INK = { r: '#e0503a', g: '#3f9a5b' }
const PASTA = Array.from({ length: 24 * 16 }, (_, i) => {
  const x = i % 24, y = Math.floor(i / 24), dx = x - 11.5, dy = y - 7.5, far = Math.hypot(dx, dy)
  return [x, y, far < 5.6 ? INK[TOP[x + '.' + y]] ?? (Math.floor(far * 1.5 + Math.atan2(dy, dx) * 1.6 + 9) % 2 ? '#f7c948' : '#eaa92b') : far < 6.3 ? '#d5e6f2' : far < 7.6 ? '#fff' : (x + y) % 8 < 4 ? '#8cc4f0' : '#a9d4f5']
})
const Photo = () => <svg className="pasta" viewBox="0 0 24 16" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A bowl of pasta">{PASTA.map(([x, y, c]) => <rect key={x + '.' + y} x={x} y={y} width="1.03" height="1.03" fill={c} />)}</svg>
const Phone = ({ photo }) => <div className="phone"><div className="shot">{photo && <Photo />}</div><b>Tomato pasta</b><span>20 min, 2 people</span><i /><i /><i /><em>Start cooking</em></div>

export function Demo() {
  const box = useRef(), seen = useSteps(box, [0]), [run, setRun] = useState(0), [at, setAt] = useState(0), [typed, setTyped] = useState(''), [reply, setReply] = useState(null), { data: rate } = useXlm()
  useEffect(() => {
    if (!seen) return
    let gone = false
    const wait = ms => new Promise((ok, stop) => setTimeout(() => gone ? stop() : ok(), still ? 0 : ms))
    ;(async () => {
      setAt(0); setReply(null); await wait(500)
      for (let i = 1; i <= SAID.length; i++) { await wait(32); setTyped(SAID.slice(0, i)) }
      await wait(350); setTyped(''); setAt(1)
      for (const [i, ms] of [1900, 1500, 1500].entries()) { await wait(ms); setAt(i + 2) }
    })().catch(() => {}) // left the page, or started again
    return () => { gone = true }
  }, [seen, run])
  useEffect(() => { if (!reply || at !== 4) return; const t = setTimeout(() => setAt(5), still ? 0 : 1600); return () => clearTimeout(t) }, [reply, at])

  const over = at === 5, paid = over && reply === 'once', asking = at === 4 && !reply, spent = (at > 2 ? AI : 0) + (paid ? PHOTO : 0), left = START - spent
  return <Rate value={rate ?? null}><div className="demo" ref={box} role="group" aria-label="A demo of the Sip app">
    <aside aria-hidden="true">
      <span className="logo"><Drop />Sip</span>
      <span className="row"><Icon name="plus" />New chat</span><span className="row"><Icon name="folder" />Open a folder</span>
      <small>recipes</small>
      <div className="chat" aria-current="true"><span>Recipe app</span>{asking ? <i className="dot wants" /> : at > 0 && !over && <i className="dot" />}</div><div className="chat"><span>Name ideas</span></div>
      <div className="purse"><b>{(rate ? left * rate : left).toFixed(2)}</b> {rate ? `USDC (${left.toFixed(2)} XLM)` : 'XLM left'}<span className="cells">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < 9 ? 'on' : ''} />)}</span></div>
    </aside>
    <div className="demo-main">
      <div className="bar-top"><b>Recipe app</b><span>Demo, nothing is paid</span></div>
      <div className="demo-talk"><div>
        {at > 0 && <p className="said">{SAID}</p>}
        {at > 1 && <Tool part={WROTE} folder="/demo" />}
        {at > 2 && <p>Your app works. It only needs a photo, and I can have one made.</p>}
        {at === 4 && <Tool part={tool(ASK.permission, CALL)} folder="/demo" />}
        {paid && <Tool part={tool(ASK.permission, CALL, { text: `Paid ${PHOTO} XLM.` })} folder="/demo" />}
        {paid && <Photo />}
        {over && <p>{paid ? 'Done. The photo is in your app.' : 'OK, no photo. Nothing was paid.'}</p>}
        {over && <p className="cost">Worked for {seconds(14000)}, {both(spent, rate)}</p>}
        {at > 0 && !over && !asking && <Working key={reply} hint="" />}
      </div></div>
      <div className="demo-low">
        {asking && <Ask ask={ASK} input={CALL} folder="/demo" allow={async (_, r) => setReply(r)} />}
        <div className="composer"><p className={typed && 'typed'} aria-hidden="true">{typed || 'Ask for a change'}</p>{over ? <button className="pill small" onClick={() => setRun(run + 1)}>Play again</button> : <span className="go" aria-hidden="true"><Icon name={at > 0 ? 'stop' : 'up'} /></span>}</div>
      </div>
    </div>
    <div className="preview" aria-hidden="true"><div className="url"><Icon name="reload" /><span>{at > 1 && 'localhost:3000'}</span><u /></div>{at > 1 && <Phone photo={paid} />}</div>
  </div></Rate>
}
