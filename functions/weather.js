import { makeShop } from '../server/weather.js'

let shop
export const onRequest = ({ request, env }) => (shop ??= makeShop(env.SHOP_ADDRESS))(request)
