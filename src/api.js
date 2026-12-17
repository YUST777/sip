import { CODER, OFFERED } from './prices.js'

// Where the Sip server is, and how other tools reach it. Your own: VITE_SIP_API for the site, SIP_URL for the app and the command line.
export const SERVER = (globalThis.process?.env?.SIP_URL ?? 'https://sipx.pages.dev').replace(/\/$/, '')
export const API = import.meta.env?.VITE_SIP_API ?? SERVER + '/v1'
export const MCP = API.replace(/\/v1$/, '/mcp')
export const claudeSetup = `claude mcp add --transport http sip ${MCP} --header "Authorization: Bearer $SIP_API_KEY"`

const OFFLINE = 'Can’t reach the Sip server. Try again in a moment.'

export const openCodeSetup = models => JSON.stringify({
  $schema: 'https://opencode.ai/config.json',
  model: 'sip/' + CODER.name,
  provider: {
    sip: {
      name: 'Sip', npm: '@ai-sdk/openai-compatible',
      options: { baseURL: API, apiKey: '{env:SIP_API_KEY}' },
      models: Object.fromEntries(models.map(m => [m.name, { name: m.name }])),
    },
  },
  mcp: { sip: { type: 'remote', url: MCP, headers: { Authorization: 'Bearer {env:SIP_API_KEY}' } } },
}, null, 2)

/** Asks one tiny question with a key, to prove that it works. */
export async function tryKey(key) {
  const r = await fetch(API + '/chat/completions', {
    method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ model: OFFERED[0].name, max_tokens: 400, messages: [{ role: 'user', content: 'Say hello to a new user in under eight words.' }] }),
  }).catch(() => { throw new Error(OFFLINE) })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error.message)
  return data.choices[0].message.content ?? 'It works, but the AI said nothing.'
}

/** What a person used. `session` is the proof from their wallet: address.until.signature */
export async function loadUsage(session) {
  const r = await fetch(API + '/usage', { headers: { authorization: 'Wallet ' + session } }).catch(() => { throw new Error(OFFLINE) })
  const data = await r.json()
  if (!r.ok) throw Object.assign(new Error(data.error.message), { status: r.status })
  return data
}

/** Shown by the desktop app and by the page it opens, so people know they approve their own app. */
export const codeOf = id => id.slice(0, 3).toUpperCase() + ' ' + id.slice(3, 6).toUpperCase()
