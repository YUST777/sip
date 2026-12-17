// Drifting pixel clouds, drawn small and scaled up, so it costs almost nothing.
const N = 256
export const soft = new Float32Array(N * N), grain = Float32Array.from({ length: N * N }, Math.random)
for (const [size, weight] of [[64, .5], [32, .28], [16, .14], [8, .08]]) {
  const n = N / size, g = Float32Array.from({ length: n * n }, Math.random), s = t => t * t * (3 - 2 * t)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = x / size | 0, j = y / size | 0, a = s(x / size - i), b = s(y / size - j), at = (p, q) => g[(q % n) * n + p % n]
    soft[y * N + x] += weight * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b)
  }
}
export const BLUES = [0xfffdebd5, 0xfff6cf9f, 0xffeeb05f, 0xffe29336] // ABGR

/** speed: 1 is normal, .3 is a slow drift. lift: how far up the clouds reach, from 0 to 1. The middle stays clear for the text. Returns what stops it. */
export function sky(canvas, lift, speed) {
  const ctx = canvas.getContext('2d'), CELL = 5
  let W, H, image, px, visible = false, last = 0
  const gone = new AbortController(), { signal } = gone
  const mouse = { x: -99, y: -99, tx: -99, ty: -99, on: 0, to: 0 } // in cells
  const size = () => {
    W = canvas.width = Math.ceil(canvas.clientWidth / CELL); H = canvas.height = Math.ceil(canvas.clientHeight / CELL)
    if (!W || !H) return // hidden
    image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer); paint(last)
  }
  function paint(t) {
    px.fill(0)
    const a = t * speed * .011 | 0, b = t * speed * .017 | 0, c = t * speed * .004 | 0
    mouse.x += (mouse.tx - mouse.x) * .18; mouse.y += (mouse.ty - mouse.y) * .18; mouse.on += (mouse.to - mouse.on) * .1
    for (let y = 0; y < H; y++) {
      const low = (y / H - (1 - lift)) / lift // 0 where clouds start, 1 at the bottom
      for (let x = 0; x < W; x++) {
        const side = Math.abs(x / W - .5) * 2, n = soft[(y * 2 + c & 255) << 8 | x + a & 255] * .6 + soft[(y * 3 + 90 - c & 255) << 8 | x * 2 - b & 255] * .4
        const far = ((x - mouse.x) ** 2 + (y - mouse.y) ** 2) / 260
        const v = (n - .56) * 3.2 + low * .95 + side * side * .55 - .5 - grain[(y & 255) << 8 | x & 255] * .62 - (far < 4 ? mouse.on * 1.5 * Math.exp(-far) : 0)
        if (v > 0) px[y * W + x] = BLUES[Math.min(3, v * 4.2 | 0)]
      }
    }
    ctx.putImageData(image, 0, 0)
  }
  canvas.parentElement.addEventListener('pointermove', e => {
    const b = canvas.getBoundingClientRect(); mouse.tx = (e.clientX - b.left) / CELL; mouse.ty = (e.clientY - b.top) / CELL
    if (!mouse.to) { mouse.x = mouse.tx; mouse.y = mouse.ty } mouse.to = 1
  }, { signal })
  canvas.parentElement.addEventListener('pointerleave', () => { mouse.to = 0 }, { signal })
  const sizes = new ResizeObserver(size), views = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  sizes.observe(canvas); views.observe(canvas)
  requestAnimationFrame(function loop(t) {
    if (signal.aborted) return
    if (visible && W && H && t - last > 33) { last = t; paint(t) }
    requestAnimationFrame(loop)
  })
  return () => { gone.abort(); sizes.disconnect(); views.disconnect() }
}
