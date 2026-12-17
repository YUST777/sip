// A demo seller, separate from Sip: real weather for 0.01 USDC, sold with x402 on Stellar testnet.
// Anyone with an x402 client can buy from it. Coinbase's public facilitator checks and settles the payment.
import { HTTPFacilitatorClient, x402HTTPResourceServer, x402ResourceServer } from '@x402/core/server'
import { ExactStellarScheme } from '@x402/stellar/exact/server'

/** The free weather service is sometimes busy, so it gets three tries. */
async function free(url, tries = 3) {
  const r = await fetch(url).catch(() => null)
  if (r?.ok) return r.json()
  if (tries === 1) throw new Error('The weather service isn’t answering.')
  await new Promise(done => setTimeout(done, 1500)); return free(url, tries - 1)
}
async function weather(city) {
  const place = (await free('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city))).results?.[0]
  if (!place) return null
  const { current } = await free(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m,relative_humidity_2m`)
  return { city: place.name, country: place.country, temperature_c: current.temperature_2m, wind_kmh: current.wind_speed_10m, humidity: current.relative_humidity_2m, time: current.time }
}

/** payTo: who gets the money. An error is never charged, because the payment only settles after there is an answer. */
export function makeShop(payTo) {
  const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: 'https://x402.org/facilitator' })).register('stellar:testnet', new ExactStellarScheme())
  const shop = new x402HTTPResourceServer(server, { 'GET /weather': { accepts: { scheme: 'exact', price: '$0.01', network: 'stellar:testnet', payTo }, description: 'The weather now in a city', mimeType: 'application/json' } })
  let ready
  return async request => {
    const url = new URL(request.url), header = name => request.headers.get(name) ?? undefined
    if (url.pathname !== '/weather' || request.method !== 'GET') return Response.json({ error: 'Use GET /weather?city=Cairo' }, { status: 404 })
    const say = r => new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? {}), { status: r.status, headers: r.headers })
    try {
      await (ready ??= shop.initialize().catch(e => { ready = null; throw e }))
      const adapter = { getHeader: header, getMethod: () => 'GET', getPath: () => url.pathname, getUrl: () => request.url, getAcceptHeader: () => 'application/json', getUserAgent: () => header('user-agent') ?? '', getQueryParams: () => Object.fromEntries(url.searchParams), getQueryParam: name => url.searchParams.get(name) ?? undefined }
      const context = { adapter, path: url.pathname, decodedPath: url.pathname, method: 'GET', paymentHeader: header('payment-signature') ?? header('x-payment') }
      const asked = await shop.processHTTPRequest(context)
      if (asked.type !== 'payment-verified') return asked.response ? say(asked.response) : Response.json({ error: 'No price for that.' }, { status: 500 }) // never for free by mistake
      const now = await weather(url.searchParams.get('city') || 'Cairo')
      if (!now) return Response.json({ error: 'No such city.' }, { status: 404 })
      const body = JSON.stringify(now), done = await shop.processSettlement(asked.paymentPayload, asked.paymentRequirements, asked.declaredExtensions, { request: context, responseBody: Buffer.from(body), responseHeaders: {} }, undefined, asked.beforeHandlerSettlement)
      return done.success ? new Response(body, { headers: { ...done.headers, 'content-type': 'application/json', 'cache-control': 'private' } }) : say(done.response)
    } catch (e) { console.error(e.message); return Response.json({ error: 'The shop has a problem. Nothing was sold.' }, { status: 502 }) }
  }
}
