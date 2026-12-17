// Dollars per million tokens. Sip adds nothing on top.
// [name, maker, input, output, the model's name at Cloudflare]. From developers.cloudflare.com/workers-ai/platform/pricing on 2026-12-17.
const CLOUD = [
  ['gpt-oss-120b', 'OpenAI', .35, .75, '@cf/openai/gpt-oss-120b'],
  ['gpt-oss-20b', 'OpenAI', .2, .3, '@cf/openai/gpt-oss-20b'],
  ['gemma-4-26b', 'Google', .1, .3, '@cf/google/gemma-4-26b-a4b-it'],
  ['glm-4.7-flash', 'Z.ai', .06, .4, '@cf/zai-org/glm-4.7-flash'],
  ['llama-4-scout', 'Meta', .27, .85, '@cf/meta/llama-4-scout-17b-16e-instruct'],
  ['llama-3.2-3b', 'Meta', .051, .335, '@cf/meta/llama-3.2-3b-instruct'],
  ['granite-4-micro', 'IBM', .017, .112, '@cf/ibm-granite/granite-4.0-h-micro'],
].map(([name, maker, input, output, cloud]) => ({ name, maker, input, output, cloud, cached: 1, hidden: 1000 }))

// For a server on your own computer with your own AI key. SIP_OWN_AI=1 turns these on. Change them to what your provider has.
// `cached` is what a token the AI saw before costs, compared to a new one. `hidden` is the most text the provider adds to a request and bills for.
const OWN = [['gpt-6.2-sol', 'OpenAI', .03, .15], ['gpt-6.3-astra', 'OpenAI', .12, .6], ['gpt-6.1-terra', 'OpenAI', .015, .075]]
  .map(([name, maker, input, output]) => ({ name, maker, input, output, cached: .05, hidden: 40_000 }))

export const OFFERED = globalThis.process?.env?.SIP_OWN_AI || import.meta.env?.VITE_SIP_OWN_AI ? OWN : CLOUD
/** The one for coding agents. They read a lot, so it must be cheap to read with. */
export const CODER = OFFERED.find(m => m.name === 'glm-4.7-flash') ?? OFFERED[0]

/** What one XLM costs in dollars now, on Stellar's own exchange. The USDC is the one Circle issues. */
export async function xlmPrice() {
  const r = await fetch('https://horizon.stellar.org/order_book?selling_asset_type=native&buying_asset_type=credit_alphanum4&buying_asset_code=USDC&buying_asset_issuer=GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN&limit=1')
  const book = await r.json(), p = (Number(book.bids[0].price) + Number(book.asks[0].price)) / 2
  if (!(p > 0)) throw new Error('No XLM price')
  return p
}
/** "0.0012 USDC (0.0060 XLM)". Only the XLM when nobody knows its price. The money that moves is always XLM. */
export function both(xlm, dollars, places = 4) {
  const show = n => n > 0 && n < 10 ** -places ? '<' + (10 ** -places).toFixed(places) : n.toFixed(places)
  return dollars ? `${show(xlm * dollars)} USDC (${show(xlm)} XLM)` : `${show(xlm)} XLM`
}
export const cost = (m, read, written) => (read * m.input + written * m.output) / 1e6
/** Tokens for an amount, when 4 of every 5 tokens are read and 1 is written. */
export const tokensFor = (dollars, m) => dollars / cost(m, .8, .2)
export const short = n => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n))
export const price = n => '$' + (n >= 1 ? n.toFixed(2) : n.toFixed(3).replace(/0$/, ''))
