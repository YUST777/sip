// The money rules, with no network in them.
import { OFFERED } from '../src/prices.js'

const HIDDEN = 40_000 // Modelflare adds its own text to every request and bills for it: usually 7,000 to 12,500 tokens, about 31,000 once

const MAX_OUTPUT = 32_000, MIN_OUTPUT = 16
const refuse = (status, message) => { throw Object.assign(new Error(message), { status }) }

/** Dollars to the smallest unit of XLM, rounded up. */
export const toXlm = (dollars, xlmPrice) => BigInt(Math.ceil(dollars / xlmPrice * 1e7))

/** What a finished answer costs in dollars, from the token counts the AI sent back. */
export function usageCost(model, usage) {
  const cached = Math.min(usage.prompt_tokens_details?.cached_tokens ?? 0, usage.prompt_tokens)
  return ((usage.prompt_tokens - cached + cached * model.cached) * model.input + usage.completion_tokens * model.output) / 1e6
}

// Only these go to the AI. Anything else could raise the price, like a faster service tier.
const ALLOWED = ['messages', 'stream', 'reasoning_effort', 'temperature', 'top_p', 'stop', 'tools', 'tool_choice', 'parallel_tool_calls', 'response_format', 'prompt_cache_key']

/**
 * Checks a request before it costs anything. Returns what to send, and the most it could cost.
 * The answer is cut to what `available` can pay for, so a key can't pass its limit in the middle of one.
 */
export function plan(body, size, available, xlmPrice) {
  const model = OFFERED.find(m => m.name === body?.model)
  if (!model) refuse(404, 'Sip has no model with that name. GET /v1/models lists them.')
  if (!Array.isArray(body.messages) || !body.messages.length) refuse(400, 'messages is missing.')
  for (const m of body.messages) if (Array.isArray(m?.content)) for (const part of m.content) {
    // A link hides how big the file is, so its cost can't be checked first.
    if (part?.type !== 'text' && !part?.image_url?.url?.startsWith?.('data:')) refuse(400, 'Send images as data URLs. Other files are not supported.')
  }
  const read = (size + HIDDEN) * model.input / 1e6 // a token is at least one byte
  const money = Number(available) / 1e7 * xlmPrice
  const asked = body.max_completion_tokens ?? body.max_tokens ?? MAX_OUTPUT
  if (!Number.isInteger(asked) || asked < 1) refuse(400, 'max_tokens must be a whole number above 0.')
  const affordable = Math.floor((money - read) / model.output * 1e6)
  if (affordable < Math.min(asked, MIN_OUTPUT)) refuse(402, 'This key has no money left, or reached its limit. Add XLM or raise the limit in Sip.')
  const max = Math.min(asked, MAX_OUTPUT, affordable)
  const send = { model: model.name, max_completion_tokens: max }
  for (const k of ALLOWED) if (body[k] !== undefined) send[k] = body[k]
  if (send.stream) send.stream_options = { include_usage: true }
  return { model, send, most: toXlm(read + max * model.output / 1e6, xlmPrice) }
}

/** Finds the token counts in a streamed answer, however the network cuts it up. */
export function usageReader() {
  const decoder = new TextDecoder()
  let rest = '', usage = null
  return {
    push(chunk) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n')
      rest = lines.pop()
      for (const line of lines) if (line.startsWith('data:') && line.includes('"usage"')) {
        try { usage = JSON.parse(line.slice(5)).usage ?? usage } catch { /* not JSON, so not ours */ }
      }
    },
    get usage() { return usage },
  }
}
