// shortcut: draft prices in US dollars per million tokens, copied from modelflare.dev/pricing on 2026-12-17.
// Their lowest tier needs a 20 or 50 dollar top-up, and reselling needs their written approval. Replace before launch.
// [model, maker, input, output, official input, official output, what a cached token costs compared to a new one]
export const MODELS = [
  ['gpt-6.2-sol', 'OpenAI', .03, .15, 2, 10, .05],
  ['gpt-6.3-astra', 'OpenAI', .12, .6, 8, 40, .05],
  ['gpt-6.1-terra', 'OpenAI', .015, .075, 1, 5, .05],
  ['claude-opus-5-5', 'Anthropic', .4, 2, 4, 20, .05],
  ['claude-sonnet-5-5', 'Anthropic', .2, 1, 2, 10, .1],
  ['claude-fable-5-2', 'Anthropic', .8, 4, 8, 40, .025],
  ['gemini-4-neon', 'Google', .45, 2.25, 3, 15, .05],
  ['gemini-3.8-flash', 'Google', .225, 1.125, 1.5, 7.5, .1],
  ['grok-4.7', 'xAI', .02, .06, 2, 6, .25],
  ['deepseek-v4.1-flash', 'DeepSeek', .105422, .421687, .301205, 1.2048, .02],
  ['kimi-k3.1-pro', 'Moonshot AI', .685241, 3.5843, 1.9578, 10.241, .1],
].map(([name, maker, input, output, wasIn, wasOut, cached]) => ({ name, maker, input, output, wasIn, wasOut, cached }))

// shortcut: our AI key only works for the GPT models. Widen this when it covers the others.
export const OFFERED = MODELS.filter(m => m.maker === 'OpenAI')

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
