// Accounts, on Cloudflare. Google says who someone is. Each account has one wallet. We keep a first name, the wallet's address and the key names. No email.
// shortcut: for a test wallet we also keep its secret, encrypted, so it opens on any computer. Only for test money: on mainnet, people must hold their own.
const COOKIE = '__Host-sip', DAYS = 30, GOOGLE = 'https://www.googleapis.com/oauth2/v3/certs'
const bytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const read = part => JSON.parse(new TextDecoder().decode(bytes(part)))
const no = (status, message) => Object.assign(new Error(message), { status })

/** Who the person is, or null when the token isn't really from Google, isn't for us, or is too old. */
export async function googleUser(token, client, keys, now = Date.now() / 1000) {
  try {
    const [head, body, sign] = token.split('.'), { alg, kid } = read(head), key = keys.find(k => k.kid === kid)
    if (!client || alg !== 'RS256' || !key) return null
    const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
    const real = await crypto.subtle.verify(rsa, await crypto.subtle.importKey('jwk', key, rsa, false, ['verify']), bytes(sign), new TextEncoder().encode(head + '.' + body))
    const user = read(body)
    return real && user.aud === client && ['accounts.google.com', 'https://accounts.google.com'].includes(user.iss) && user.exp > now && /^\d+$/.test(user.sub) ? user : null
  } catch { return null }
}

// ---------- The cookie: id.until.signature ----------
const hmac = secret => crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
export async function makeSession(id, secret, until = Date.now() + DAYS * 86_400_000) {
  const text = id + '.' + until, sign = new Uint8Array(await crypto.subtle.sign('HMAC', await hmac(secret), new TextEncoder().encode(text)))
  return text + '.' + Array.from(sign, b => b.toString(16).padStart(2, '0')).join('')
}
export async function readSession(cookie, secret) {
  const [, text, id, until, sign] = /^((\d+)\.(\d+))\.([0-9a-f]{64})$/.exec(cookie ?? '') ?? []
  if (!text || Number(until) < Date.now()) return null
  return await crypto.subtle.verify('HMAC', await hmac(secret), Uint8Array.from(sign.match(/../g), h => parseInt(h, 16)), new TextEncoder().encode(text)) ? id : null
}

// ---------- A test wallet's secret, encrypted for one account ----------
const b64 = data => btoa(String.fromCharCode(...data))
const lock = async secret => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sip wallet ' + secret)), 'AES-GCM', false, ['encrypt', 'decrypt'])
const how = (iv, id) => ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(id) })
export async function seal(text, id, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt(how(iv, id), await lock(secret), new TextEncoder().encode(text))))
}
export async function unseal(sealed, id, secret) {
  const [iv, data] = sealed.split('.').map(bytes)
  return new TextDecoder().decode(await crypto.subtle.decrypt(how(iv, id), await lock(secret), data))
}

/** Only key names we expect get saved. */
export const cleanNames = names => Object.fromEntries(Object.entries(names ?? {}).filter(([id, name]) => /^[0-9a-f]{64}$/.test(id) && typeof name === 'string').slice(0, 100).map(([id, name]) => [id, name.slice(0, 24)]))
/** What the browser may know. The wallet's secret has its own address. */
const show = row => row && { name: row.name, wallet: row.address ? { kind: row.kind, address: row.address } : null, names: JSON.parse(row.names ?? '{}') }

const set = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`
const json = (data, headers) => Response.json(data, { headers: { 'cache-control': 'no-store', ...headers } })
const signedIn = row => { if (!row) throw no(401, 'Sign in again.'); return row }
const ROUTES = {
  async 'GET /api/me'({ env, one }) { return json({ client: env.GOOGLE_CLIENT_ID || null, user: show(await one('select * from accounts where id = ?')) }) },
  async 'POST /api/login'({ env, body }) {
    const keys = (await (await fetch(GOOGLE, { cf: { cacheTtl: 3600 } })).json()).keys, who = await googleUser(String(body.credential), env.GOOGLE_CLIENT_ID, keys)
    if (!who) throw no(401, 'Google didn’t confirm that. Please try again.')
    const row = await env.DB.prepare('insert into accounts (id, name) values (?, ?) on conflict (id) do update set name = excluded.name returning *').bind(who.sub, String(who.given_name ?? who.name ?? 'You').slice(0, 40)).first()
    return json({ user: show(row) }, { 'set-cookie': set(await makeSession(who.sub, env.SESSION_SECRET), DAYS * 86_400) })
  },
  async 'PUT /api/names'({ one, body }) { return json({ user: show(signedIn(await one('update accounts set names = ?2 where id = ?1 returning *', JSON.stringify(cleanNames(body.names))))) }) },
  /** Registers the account's wallet. A test wallet is never replaced, because the money in it would be lost. */
  async 'PUT /api/wallet'({ env, id, one, body: { kind, address, secret } }) {
    signedIn(id)
    if (!['freighter', 'test'].includes(kind) || !/^G[A-Z2-7]{55}$/.test(address) || (kind === 'test' && !/^S[A-Z2-7]{55}$/.test(secret))) throw no(400, 'That isn’t a wallet.')
    const row = await one('update accounts set kind = ?2, address = ?3, sealed = ?4 where id = ?1 and sealed is null returning *', kind, address, kind === 'test' ? await seal(secret, id, env.SESSION_SECRET) : null)
    if (!row) throw no(409, 'This account already has a wallet. Reload the page.')
    return json({ user: show(row) })
  },
  async 'GET /api/wallet'({ env, id, one }) {
    const { sealed } = signedIn(await one('select sealed from accounts where id = ?'))
    if (!sealed) throw no(404, 'This account has no test wallet.')
    return json({ secret: await unseal(sealed, id, env.SESSION_SECRET) })
  },
  async 'POST /api/logout'() { return json({}, { 'set-cookie': set('', 0) }) },
}
export async function onRequest({ request, env }) {
  try {
    const route = ROUTES[request.method + ' ' + new URL(request.url).pathname]
    if (!route) throw no(404, 'Nothing here.')
    let body = {}
    if (request.method !== 'GET') {
      // Other sites can't send JSON here without asking first, and we never say yes.
      if (!/^application\/json/.test(request.headers.get('content-type') ?? '')) throw no(415, 'Send JSON.')
      const text = await request.text(); if (text.length > 20_000) throw no(413, 'Too big.')
      try { body = JSON.parse(text) ?? {} } catch { throw no(400, 'That isn’t JSON.') }
    }
    const cookie = new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(request.headers.get('cookie') ?? '')?.[1]
    const id = await readSession(cookie, env.SESSION_SECRET), one = (sql, ...more) => id && env.DB.prepare(sql).bind(id, ...more).first()
    return await route({ env, body, id, one })
  } catch (e) {
    if (!e.status) console.error(e)
    return Response.json({ error: e.status ? e.message : 'Something broke in Sip.' }, { status: e.status ?? 500 })
  }
}
