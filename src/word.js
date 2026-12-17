// The footer: the word SIP as three pixel tanks. They fill up when you reach them, and the water follows the mouse.
import { soft, grain, BLUES } from './sky.js'
const GLYPHS = ['1111101011111', '1000001010001', '1111101011111', '0000101010000', '1111101010000'] // S I P
const COLS = 13, ROWS = 5, FULL = .62, EMPTY = 0xff4a360e // ABGR

export function word(canvas, still) {
  const ctx = canvas.getContext('2d'), mouse = { x: 0, pull: 0, to: 0 }
  let W, H, cell, image, px, visible = false, last = 0, level = still ? FULL : 0, gone = false
  function size() {
    cell = canvas.clientWidth < 700 ? 4 : 7
    W = canvas.width = Math.ceil(canvas.clientWidth / cell); H = canvas.height = Math.ceil(canvas.clientHeight / cell)
    image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer); paint(last)
  }
  function paint(t) {
    mouse.pull += (mouse.to - mouse.pull) * .08
    const a = t * .009 | 0, b = t * .006 | 0
    for (let x = 0; x < W; x++) {
      const bump = mouse.pull * Math.exp(-(((x - mouse.x) / (W * .09)) ** 2))
      const top = H * (1 - level) + Math.sin(x * .05 + t * .0021) * H * .03 + Math.sin(x * .021 - t * .0014) * H * .035 - bump * H * .3
      for (let y = 0; y < H; y++) {
        const i = y * W + x
        if (GLYPHS[y * ROWS / H | 0][x * COLS / W | 0] !== '1') { px[i] = 0; continue }
        const d = y - top, g = grain[(y & 255) << 8 | x & 255]
        if (d < 0) { px[i] = EMPTY; continue }
        const light = soft[(y * 3 + b & 255) << 8 | x * 2 + a & 255] - .5
        px[i] = d < 3 && g > .45 ? 0xffffffff : BLUES[Math.max(0, Math.min(3, 1 + light * 5 + g * 1.1 + d / H * .8 | 0))]
      }
    }
    ctx.putImageData(image, 0, 0)
  }
  canvas.addEventListener('pointermove', e => { mouse.x = (e.clientX - canvas.getBoundingClientRect().left) / cell; mouse.to = 1 })
  canvas.addEventListener('pointerleave', () => { mouse.to = 0 })
  const sizes = new ResizeObserver(size), views = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  sizes.observe(canvas); views.observe(canvas)
  if (!still) requestAnimationFrame(function loop(t) {
    if (gone) return
    if (visible && t - last > 33) { last = t; level += (FULL - level) * .025; paint(t) }
    requestAnimationFrame(loop)
  })
  return () => { gone = true; sizes.disconnect(); views.disconnect() }
}
