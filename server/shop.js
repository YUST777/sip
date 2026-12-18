// The picture shop on this computer. It has no AI, so it draws a pattern and says so. The public one is https://sipx.pages.dev/image
import { serve } from './node.js'
import { makeShop, memoryKeep, practiceDrawing } from './picture.js'

const { SHOP_ADDRESS } = process.env, PORT = Number(process.env.SHOP_PORT ?? 4182)
if (!SHOP_ADDRESS) { console.error('Missing SHOP_ADDRESS in .env'); process.exit(1) }
serve(makeShop(SHOP_ADDRESS, { draw: async prompt => practiceDrawing(prompt), keep: memoryKeep() }), PORT, () => console.log(`Picture shop on http://127.0.0.1:${PORT}/image?prompt=a+cat+on+the+moon`))
