// A key drawn in pixels. The last 8 letters (0-9, a-f) decide the shape of its teeth, so every key looks different.
const HEX = '0123456789abcdef'
const RING = ['..####..', '.######.', '###..###', '##....##', '##....##', '###..###', '.######.', '..####..']
export const BLUES = ['#1e7fd0', '#3696e2', '#5fb0ee', '#1569ae']

export function shape(key) {
  const on = new Set()
  RING.forEach((row, y) => [...row].forEach((c, x) => c === '#' && on.add(x + ',' + y)))
  for (let x = 7; x < 26; x++) { on.add(x + ',3'); on.add(x + ',4') }
  ;[...key.slice(-8)].forEach((c, i) => { for (let d = 0; d < 1 + HEX.indexOf(c) % 5; d++) { on.add(10 + i * 2 + ',' + (5 + d)); if (HEX.indexOf(c) > 9) on.add(11 + i * 2 + ',' + (5 + d)) } })
  return [...on].map(p => p.split(',').map(Number))
}
