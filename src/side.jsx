// The side bar that the dashboard and the desktop app share. It can close to a thin row of icons.
import { useEffect, useState } from 'react'
import { BLUES } from './pixelkey.js'
import { Drop } from './ui.jsx'

const ICONS = {
  home: ['...##...', '..####..', '.######.', '########', '.######.', '.##..##.', '.##..##.', '........'],
  key: ['........', '.###....', '#...#...', '#...####', '#...#.##', '.###...#', '........', '........'],
  bars: ['......##', '......##', '...##.##', '...##.##', '##.##.##', '##.##.##', '##.##.##', '........'],
  swap: ['.....#..', '########', '.....#..', '........', '..#.....', '########', '..#.....', '........'],
  plug: ['..#..#..', '..#..#..', '.######.', '.######.', '..####..', '...##...', '...##...', '........'],
  panel: ['########', '#.#....#', '#.#....#', '#.#....#', '#.#....#', '#.#....#', '########', '........'],
  leave: ['####....', '#....#..', '#.....#.', '#..#####', '#.....#.', '#....#..', '####....', '........'],
  plus: ['...##...', '...##...', '...##...', '########', '########', '...##...', '...##...', '...##...'],
  folder: ['###.....', '########', '#......#', '#......#', '#......#', '########', '........', '........'],
  up: ['...##...', '..####..', '.######.', '##.##.##', '...##...', '...##...', '...##...', '........'],
  stop: ['........', '.######.', '.######.', '.######.', '.######.', '.######.', '.######.', '........'],
  reload: ['.####.#.', '#....##.', '#...###.', '#.......', '#.......', '#.....#.', '.#####..', '........'],
  bin: ['..####..', '########', '.#....#.', '.#.##.#.', '.#.##.#.', '.#....#.', '.######.', '........'],
}
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 8 8" aria-hidden="true"><path d={ICONS[name].flatMap((row, y) => [...row].map((c, x) => c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')} /></svg>

/** A little face made from an address, so two wallets never look the same. */
export function Face({ id }) {
  const bit = i => id.charCodeAt(2 + i * 3 % 50) + i, color = BLUES[id.charCodeAt(9) % 4]
  return <svg className="face" viewBox="0 0 5 5" aria-hidden="true">{Array.from({ length: 15 }, (_, i) => bit(i) % 2 ? [...new Set([i % 3, 4 - i % 3])].map(x => <rect key={i + '-' + x} x={x} y={i / 3 | 0} width="1.02" height="1.02" fill={color} />) : null)}</svg>
}

/** Remembers if it is open. Ctrl+B or Cmd+B also works. */
export function useSide() {
  const [open, setOpen] = useState(() => localStorage.getItem('sip.side') !== 'closed')
  useEffect(() => { localStorage.setItem('sip.side', open ? 'open' : 'closed') }, [open])
  useEffect(() => {
    const key = e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); setOpen(o => !o) } }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [])
  return [open, () => setOpen(o => !o)]
}

/** `logo` wraps the mark, so a page can make it a link. `data-tip` is the name people see when it's closed. */
export const Side = ({ open, toggle, logo = mark => <span className="logo">{mark}</span>, children }) => <aside className="side-bar">
  <div className="side-top">{logo(<><Drop /><span>Sip</span></>)}<button className="side-toggle" aria-expanded={open} aria-label={open ? 'Close the side bar' : 'Open the side bar'} data-tip={open ? null : 'Open'} title={open ? 'Close (Ctrl+B)' : undefined} onClick={toggle}><Icon name="panel" /></button></div>
  {children}
</aside>
