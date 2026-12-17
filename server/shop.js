// A demo seller, separate from Sip: real weather for 0.01 USDC, sold with x402 on Stellar testnet.
// Anyone with an x402 client can buy from it. Coinbase's public facilitator checks and settles the payment.
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import express from 'express'
import { HTTPFacilitatorClient } from '@x402/core/server'
import { paymentMiddleware, x402ResourceServer } from '@x402/express'
import { ExactStellarScheme } from '@x402/stellar/exact/server'

setDefaultAutoSelectFamilyAttemptTimeout(3000) // Node gives up on an address after 250 ms, too short for far away servers

const payTo = process.env.SHOP_ADDRESS, PORT = Number(process.env.SHOP_PORT ?? 4182)
if (!payTo) { console.error('Missing SHOP_ADDRESS in .env'); process.exit(1) }

const seller = new x402ResourceServer(new HTTPFacilitatorClient({ url: 'https://x402.org/facilitator' })).register('stellar:testnet', new ExactStellarScheme())
const app = express()
app.use(paymentMiddleware({ 'GET /weather': { accepts: { scheme: 'exact', price: '$0.01', network: 'stellar:testnet', payTo }, description: 'The weather now in a city', mimeType: 'application/json' } }, seller))
app.get('/weather', async (req, res) => {
  const find = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(String(req.query.city ?? 'Cairo')))).json()
  const place = find.results?.[0]
  if (!place) return res.status(404).json({ error: 'No such city.' }) // an error is never charged
  const now = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m,relative_humidity_2m`)).json()
  res.json({ city: place.name, country: place.country, temperature_c: now.current.temperature_2m, wind_kmh: now.current.wind_speed_10m, humidity: now.current.relative_humidity_2m, time: now.current.time })
})
app.listen(PORT, '127.0.0.1', () => console.log(`Weather shop on http://127.0.0.1:${PORT}/weather?city=Cairo`))
