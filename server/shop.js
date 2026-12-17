// The weather shop on this computer. The public one is https://sipx.pages.dev/weather
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'
import { serve } from './node.js'
import { makeShop } from './weather.js'

setDefaultAutoSelectFamilyAttemptTimeout(3000) // Node gives up on an address after 250 ms, too short for far away servers
const { SHOP_ADDRESS } = process.env, PORT = Number(process.env.SHOP_PORT ?? 4182)
if (!SHOP_ADDRESS) { console.error('Missing SHOP_ADDRESS in .env'); process.exit(1) }
serve(makeShop(SHOP_ADDRESS), PORT, () => console.log(`Weather shop on http://127.0.0.1:${PORT}/weather?city=Cairo`))
