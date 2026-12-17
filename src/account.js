// The Google account and its wallet, kept by functions/api on Cloudflare.
const ask = async (method, path, body) => {
  const r = await fetch('/api/' + path, { method, headers: body && { 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  if (!/json/.test(r.headers.get('content-type'))) return {} // no accounts here
  const data = await r.json(); if (!r.ok) throw new Error(data.error); return data
}
/** { client, user }. `client` is empty when Google sign-in isn't set up. */
export const me = () => ask('GET', 'me')
export const signIn = credential => ask('POST', 'login', { credential })
export const signOut = () => ask('POST', 'logout', {})
export const saveNames = names => ask('PUT', 'names', { names })
/** Makes this the account's wallet. */
export const register = wallet => ask('PUT', 'wallet', wallet)
export const walletSecret = async () => (await ask('GET', 'wallet')).secret

let google = null
/** Google's own button. They don't allow drawing your own. */
export async function googleButton(box, client, onToken) {
  google ??= new Promise((done, fail) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client?hl=en'; s.onload = () => done(window.google.accounts.id); s.onerror = () => { google = null; fail(new Error('Can’t reach Google. Check your internet, then reload.')) }; document.head.append(s) })
  const id = await google
  id.initialize({ client_id: client, callback: r => onToken(r.credential) })
  id.renderButton(box, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'en', width: 260 })
}
