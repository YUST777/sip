// Draws one picture per section of the DoraHacks page, in Sip's style. Run: node docs/art/draw.mjs docs/art
import { writeFileSync } from 'node:fs'
const out = process.argv[2], BLUES = ['#dff1fd', '#c4e3fa', '#8cc4f0', '#5fb0ee', '#1e7fd0'], INK = '#04202e'
// Icons are grids: # blue, o dark, + light blue, . empty.
const ICONS = {
  problem: ['..o......o..','.oooooooooo.','.o########o.','.oooooooooo.','.o+.+.+.+.o.','.o.+.+.+.+o.','.o+.+.+.+.o.','.o.+.+.+.+o.','.o+.+.+##.o.','.o.+.+.##+o.','.oooooooooo.','............'],
  who: ['............','..##....##..','.####..####.','.####..####.','..##....##..','............','.####..####.','######.#####','######.#####','######.#####','............','............'],
  how: ['....oooo....','...o####o...','..o##..##o..','..o#....#o..','..o##..##o..','...o####o...','....o##o....','....o##ooo..','....o##o#o..','....o##ooo..','....o##o....','....oooo....'],
  why: ['.....##.....','...######...','.##########.','.####oo####.','.###o..o###.','.###o..o###.','.##oooooo##.','.##oo##oo##.','..#oooooo#..','...######...','....####....','.....##.....'],
  agents: ['.....oo.....','.....##.....','..oooooooo..','..o######o..','..o#o##o#o..','..o######o..','..o#oooo#o..','..oooooooo..','...+####+...','..++####++..','....#..#....','...##..##...'],
  try: ['oooooooooooo','o+o+o......o','oooooooooooo','o..........o','o.#........o','o..#.......o','o...#......o','o..#..###..o','o.#........o','o..........o','oooooooooooo','............'],
  proof: ['............','.oooo.......','.o##o.......','.o##ooo.....','.oooo#oooo..','.....oo##o..','......o##o..','......oooo#.','.........o#.','...##....##.','....##..##..','.....####...'],
  links: ['............','..oooo......','.o####o.....','.o#..#o.....','.o#..#oooo..','.o####o##o..','..oooo####o.','.....o#..#o.','.....o#..#o.','.....o####o.','......oooo..','............'],
  tech: ['............','....####....','..########..','....####....','............','..++++++++..','++++++++++++','..++++++++..','............','..oooooooo..','oooooooooooo','..oooooooo..'],
  next: ['............','..oooooooo..','..o######o..','...o####o...','....o##o....','.....oo.....','.....oo.....','....o++o....','...o++++o...','..o++++++o..','..oooooooo..','............'],
}
const TEXT = {
  problem: ['Plans charge every month.', 'Agents spend without brakes.'],
  who: ['For people with agents,', 'and agents that pay.'],
  how: ['XLM in, a key with a limit,', 'pay per answer, take back the rest.'],
  why: ['The contract holds the money', 'and enforces the limit.'],
  agents: ['Agents pay APIs with x402,', 'up to their key’s limit.'],
  try: ['Five commands.', 'A real answer, paid on Stellar.'],
  proof: ['Every charge is a transaction', 'anyone can check.'],
  links: ['The site, the code,', 'the app and the video.'],
  tech: ['Soroban, x402, MCP,', 'Cloudflare and Electron.'],
  next: ['Testnet today.', 'What’s left is in the README.'],
}
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (const [name, grid] of Object.entries(ICONS)) {
  const W = 1200, H = 340, P = 20, sq = []
  for (let y = 0; y < H / P; y++) for (let x = 0; x < W / P; x++) { // a pixel sky that thickens to the right
    const t = x / (W / P), r = rand()
    if (r < t * t * .9) sq.push(`<rect x="${x * P}" y="${y * P}" width="${P}" height="${P}" fill="${BLUES[Math.min(4, (r * 6 + t * 2) | 0)]}" opacity="${(.35 + t * .55).toFixed(2)}"/>`)
  }
  const C = 18, ox = 870, oy = (H - 12 * C) / 2, icon = []
  grid.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') icon.push(`<rect x="${ox + x * C}" y="${oy + y * C}" width="${C}" height="${C}" fill="${c === 'o' ? INK : c === '#' ? '#1e7fd0' : '#8cc4f0'}"/>`) }))
  const [a, b] = TEXT[name]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="crispEdges">
<rect width="${W}" height="${H}" rx="28" fill="#f4faff"/>${sq.join('')}
<rect x="${ox - 36}" y="${oy - 36}" width="${12 * C + 72}" height="${12 * C + 72}" rx="36" fill="#fff" opacity=".92"/>${icon.join('')}
<text x="64" y="150" font-family="Funnel Display, sans-serif" font-weight="600" font-size="50" letter-spacing="-1.6" fill="${INK}">${a}</text>
<text x="64" y="214" font-family="Funnel Display, sans-serif" font-weight="600" font-size="50" letter-spacing="-1.6" fill="#1e7fd0">${b}</text>
</svg>`
  writeFileSync(`${out}/${name}.svg`, svg)
}
