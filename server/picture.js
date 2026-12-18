// A demo seller, separate from Sip: a picture made by AI for 0.01 USDC, sold with x402 on Stellar testnet.
// Anyone with an x402 client can buy from it. Coinbase's public facilitator checks and settles the payment.
//   GET /image?prompt=a cat on the moon    costs 0.01 USDC, and answers with a link to the picture
//   GET /image/<id>.jpg                     the picture itself, free, for a day
import { HTTPFacilitatorClient, x402HTTPResourceServer, x402ResourceServer } from '@x402/core/server'
import { ExactStellarScheme } from '@x402/stellar/exact/server'

export const KEEP = 86_400_000 // a picture stays for a day

/**
 * payTo: who gets the money. draw(prompt): the picture, as { bytes, type }.
 * keep: { save(id, picture), load(id), today() }, where today() is how many were made since 00:00 UTC. most: how many a day.
 * The payment only settles once the picture is saved, so a failed picture is never paid for.
 */
export function makeShop(payTo, { draw, keep, most = 15 }) {
  const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: 'https://x402.org/facilitator' })).register('stellar:testnet', new ExactStellarScheme())
  const shop = new x402HTTPResourceServer(server, { 'GET /image': { accepts: { scheme: 'exact', price: '$0.01', network: 'stellar:testnet', payTo }, description: 'A picture made by AI from your words', mimeType: 'application/json' } })
  let ready
  return async request => {
    const url = new URL(request.url), header = name => request.headers.get(name) ?? undefined, prompt = url.searchParams.get('prompt')?.trim() ?? ''
    const say = r => new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? {}), { status: r.status, headers: r.headers })
    const id = /^\/image\/([a-f0-9]{32})\.(jpg|svg)$/.exec(url.pathname)?.[1]
    if (id && request.method === 'GET') {
      const picture = await keep.load(id)
      return picture ? new Response(picture.bytes, { headers: { 'content-type': picture.type, 'cache-control': 'public, max-age=86400' } }) : Response.json({ error: 'No picture here. They stay for a day.' }, { status: 404 })
    }
    if (url.pathname !== '/image' || request.method !== 'GET') return Response.json({ error: 'Use GET /image?prompt=a cat on the moon' }, { status: 404 })
    try {
      if (await keep.today() >= most) return Response.json({ error: 'That’s all the pictures for today. It starts again at 00:00 UTC.' }, { status: 429 }) // before any payment
      await (ready ??= shop.initialize().catch(e => { ready = null; throw e }))
      const adapter = { getHeader: header, getMethod: () => 'GET', getPath: () => url.pathname, getUrl: () => request.url, getAcceptHeader: () => 'application/json', getUserAgent: () => header('user-agent') ?? '', getQueryParams: () => Object.fromEntries(url.searchParams), getQueryParam: name => url.searchParams.get(name) ?? undefined }
      const context = { adapter, path: url.pathname, decodedPath: url.pathname, method: 'GET', paymentHeader: header('payment-signature') ?? header('x-payment') }
      const asked = await shop.processHTTPRequest(context)
      if (asked.type !== 'payment-verified') return asked.response ? say(asked.response) : Response.json({ error: 'No price for that.' }, { status: 500 }) // never for free by mistake
      if (prompt.length < 3 || prompt.length > 300) return Response.json({ error: 'Say what to draw, in 3 to 300 letters: ?prompt=a cat on the moon' }, { status: 400 })
      const picture = await draw(prompt), name = crypto.randomUUID().replaceAll('-', '') + (picture.type === 'image/svg+xml' ? '.svg' : '.jpg')
      await keep.save(name.slice(0, 32), picture)
      const body = JSON.stringify({ prompt, image: `${url.origin}/image/${name}`, until: new Date(Date.now() + KEEP).toISOString() })
      const done = await shop.processSettlement(asked.paymentPayload, asked.paymentRequirements, asked.declaredExtensions, { request: context, responseBody: Buffer.from(body), responseHeaders: {} }, undefined, asked.beforeHandlerSettlement)
      return done.success ? new Response(body, { headers: { ...done.headers, 'content-type': 'application/json', 'cache-control': 'private' } }) : say(done.response)
    } catch (e) { console.error(e.message); return Response.json({ error: 'The shop has a problem. Nothing was sold.' }, { status: 502 }) }
  }
}

/** For a shop on this computer, which has no AI: a pattern made from the words, and it says so. */
export function practiceDrawing(prompt) {
  let seed = [...prompt].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)
  const next = () => (seed = Math.imul(seed ^ seed >>> 15, 2246822507) >>> 0) / 2 ** 32, BLUES = ['#dff1fd', '#8cc4f0', '#5fb0ee', '#1e7fd0', '#145f9f']
  const squares = Array.from({ length: 64 }, (_, i) => `<rect x="${i % 8}" y="${i >> 3}" width="1" height="1" fill="${BLUES[next() * 5 | 0]}"/>`).join('')
  const words = prompt.replace(/[<>&"']/g, '')
  return { type: 'image/svg+xml', bytes: new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 9.2" width="512" height="589" shape-rendering="crispEdges">${squares}<text x="4" y="8.85" font-size=".42" text-anchor="middle" font-family="sans-serif">Practice picture: ${words}</text></svg>`) }
}

/** Pictures in memory, for a shop on this computer. */
export function memoryKeep() {
  const all = new Map(), day = () => new Date().toISOString().slice(0, 10)
  return {
    save: async (id, picture) => all.set(id, { ...picture, at: Date.now() }),
    load: async id => { const p = all.get(id); return p && Date.now() - p.at < KEEP ? p : undefined },
    today: async () => [...all.values()].filter(p => new Date(p.at).toISOString().startsWith(day())).length,
  }
}
