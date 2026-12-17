// Accounts, on Cloudflare. Google says who someone is. We keep their first name, which wallet they use and their key names. No email, no keys.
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

/** Only what we expect gets saved. */
export function clean({ wallet, names }) {
  const good = wallet && ['freighter', 'test'].includes(wallet.kind) && /^G[A-Z2-7]{55}$/.test(wallet.address)
  return {
    ...(good && { wallet: { kind: wallet.kind, address: wallet.address } }),
    ...(names && typeof names === 'object' && { names: Object.fromEntries(Object.entries(names).filter(([id, name]) => /^[0-9a-f]{64}$/.test(id) && typeof name === 'string').slice(0, 100).map(([id, name]) => [id, name.slice(0, 24)])) }),
  }
}

const set = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`
const json = (data, headers) => Response.json(data, { headers: { 'cache-control': 'no-store', ...headers } })
const ROUTES = {
  async 'GET /api/me'({ env, id }) { return json({ client: env.GOOGLE_CLIENT_ID || null, user: id && await env.ACCOUNTS.get(id, 'json') }) },
  async 'POST /api/login'({ env, body }) {
    const keys = (await (await fetch(GOOGLE, { cf: { cacheTtl: 3600 } })).json()).keys, who = await googleUser(String(body.credential), env.GOOGLE_CLIENT_ID, keys)
    if (!who) throw no(401, 'Google didn’t confirm that. Please try again.')
    const user = { ...await env.ACCOUNTS.get(who.sub, 'json'), name: String(who.given_name ?? who.name ?? 'You').slice(0, 40) }
    await env.ACCOUNTS.put(who.sub, JSON.stringify(user))
    return json({ user }, { 'set-cookie': set(await makeSession(who.sub, env.SESSION_SECRET), DAYS * 86_400) })
  },
  async 'PUT /api/me'({ env, id, body }) {
    const old = id && await env.ACCOUNTS.get(id, 'json')
    if (!old) throw no(401, 'Sign in again.')
    const user = { ...old, ...clean(body) }
    await env.ACCOUNTS.put(id, JSON.stringify(user)); return json({ user })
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
    return await route({ env, body, id: await readSession(cookie, env.SESSION_SECRET) })
  } catch (e) {
    if (!e.status) console.error(e)
    return Response.json({ error: e.status ? e.message : 'Something broke in Sip.' }, { status: e.status ?? 500 })
  }
}
