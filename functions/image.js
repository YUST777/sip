// The demo picture API on Cloudflare: Workers AI draws, D1 keeps the picture for a day.
import { KEEP, makeShop } from '../server/picture.js'

let shop
export function onRequest({ request, env }) {
  shop ??= makeShop(env.SHOP_ADDRESS, {
    async draw(prompt) {
      const { image } = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt, steps: 4 }) // about 173 of the 10,000 free neurons a day
      return { type: 'image/jpeg', bytes: Uint8Array.from(atob(image), c => c.charCodeAt(0)) }
    },
    keep: {
      save: (id, { type, bytes }) => env.DB.batch([
        env.DB.prepare('delete from pictures where at < ?1').bind(Date.now() - KEEP),
        env.DB.prepare('insert into pictures (id, type, bytes, at) values (?1, ?2, ?3, ?4)').bind(id, type, bytes, Date.now()),
      ]),
      async load(id) {
        const row = await env.DB.prepare('select type, bytes from pictures where id = ?1 and at > ?2').bind(id, Date.now() - KEEP).first()
        return row && { type: row.type, bytes: new Uint8Array(row.bytes) }
      },
      today: async () => (await env.DB.prepare('select count(*) n from pictures where at >= ?1').bind(Date.parse(new Date().toISOString().slice(0, 10)))).first('n'),
    },
  })
  return shop(request)
}
