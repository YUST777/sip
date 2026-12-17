// Small pieces that both the landing page and the dashboard use.
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { BLUES, shape } from './pixelkey.js'
import { xlmPrice } from './prices.js'

// Computers can ask for less motion and we follow that. Opening the site once with ?motion turns it on anyway.
if (new URLSearchParams(location.search).has('motion')) localStorage.setItem('sip.motion', 'on')
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const still = calm && localStorage.getItem('sip.motion') !== 'on'
document.documentElement.classList.toggle('still', still)
export const drift = still ? .3 : 1

/** Only for people whose computer asks for less motion, so the site never just looks broken to them. */
export const Motion = () => calm && <button type="button" className="motion" onClick={() => { localStorage.setItem('sip.motion', still ? 'on' : 'off'); location.reload() }}>{still ? 'Turn on animations' : 'Turn off animations'}</button>

/** Says something to people who use a screen reader. */
export const say = text => { document.getElementById('say').textContent = text }

/** What one XLM costs in dollars. Empty until we know. */
export const useXlm = () => useQuery({ queryKey: ['xlm'], queryFn: xlmPrice, staleTime: 60_000 })

/** Counts up once the element is well inside the screen, waiting `waits[n]` before step n + 1. */
export function useSteps(ref, waits) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    let gone = false
    const seen = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return
      seen.disconnect()
      for (const [i, ms] of waits.entries()) { await new Promise(r => setTimeout(r, still ? 0 : ms)); if (gone) return; setStep(i + 1) }
    }, { rootMargin: '0px 0px -28% 0px' })
    seen.observe(ref.current)
    return () => { gone = true; seen.disconnect() }
  }, [])
  return step
}

export function Canvas({ draw, ...rest }) {
  const ref = useRef()
  useEffect(() => draw(ref.current), [])
  return <canvas ref={ref} {...rest} />
}

export const Drop = () => <svg viewBox="0 0 8 8" aria-hidden="true"><path fill="#1e7fd0" d="M3.5 0h1v1.5h1V3h1v1.5h1v2h-1v1h-1V8h-3v-.5h-1v-1h-1v-2h1V3h1V1.5h1z" /><path fill="#dff1fd" d="M2.5 4.5h1v1.5h-1z" /></svg>
export const Logo = ({ children, ...rest }) => <Link className="logo" to="/" {...rest}>{children ?? <><Drop />Sip</>}</Link>

export const PixelKey = ({ id }) => <svg className="pixelkey" viewBox="0 0 26 10" aria-hidden="true">{shape(id).map(([x, y]) => <rect key={x + ',' + y} x={x} y={y} width=".9" height=".9" fill={BLUES[(x * 7 + y * 13) % 11 % 4]} />)}</svg>

export function Copy({ text, children, className = 'pill plain small', ...rest }) {
  const [told, setTold] = useState('')
  async function copy() {
    let t = 'Copied'
    try { await navigator.clipboard.writeText(text) } catch { t = 'Couldn’t copy' }
    setTold(t); say(t); setTimeout(() => setTold(''), 1600)
  }
  return <button type="button" className={className} onClick={copy} {...rest}>{told || children}</button>
}
