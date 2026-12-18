// The public Sip server, on Cloudflare. The AI is Cloudflare's own, and the database is D1. The rest is the same code as on a computer.
import { makeSip } from './core.js'
import { makeWallet } from './wallet.js'
import { OFFERED } from '../src/prices.js'

// Cloudflare gives 10,000 neurons a day for free, and 1,000 neurons are $0.011. We stop before that, so a busy day can't cost money.
// 7,000 for answers, and 15 pictures of about 173 each in functions/image.js.
const CAPS = { output: 4000, everyone: .077, person: .03 }, MAX_REPLY = 200_000

/** Cloudflare ends a stream with its own kind of line. This makes it look like OpenAI's, so every tool understands it. */
export function openAiLines() {
  const decoder = new TextDecoder(), encoder = new TextEncoder()
  let rest = '', id = 'sip', model = ''
  return new TransformStream({
    transform(chunk, out) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n'); rest = lines.pop()
      for (const line of lines) {
        let data; try { data = JSON.parse(line.slice(5)) } catch { /* empty, or "[DONE]" */ }
        if (data?.choices) ({ id, model } = data)
        else if (data) data = { id, object: 'chat.completion.chunk', model, choices: [], usage: data.usage }
        if (data) delete data.p
        out.enqueue(encoder.encode((data ? 'data: ' + JSON.stringify(data) : line) + '\n'))
      }
    },
    flush(out) { if (rest) out.enqueue(encoder.encode(rest)) },
  })
}

/** Only names on the public internet. Cloudflare itself can't reach anyone's home or office network. */
export function check(text) {
  const url = URL.parse(text)
  return url && url.protocol === 'https:' && !url.username && !url.password && !url.port && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(url.hostname) && !/\.(local|internal|localhost)$/.test(url.hostname) ? url : null
}
async function get(url, options) {
  const r = await fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(60_000) }), text = await r.text()
  return { status: r.status, header: name => r.headers.get(name), text: text.length > MAX_REPLY ? text.slice(0, MAX_REPLY) + '\n[cut, the rest was too long]' : text }
}

export const onRequest = ({ request, env, waitUntil }) => makeSip({
  db: {
    all: async (sql, ...values) => (await env.DB.prepare(sql).bind(...values).all()).results,
    batch: list => env.DB.batch(list.map(([sql, ...values]) => env.DB.prepare(sql).bind(...values))),
  },
  wallet: makeWallet(env.SIP_SERVER_SECRET), web: { check, fetch: get }, caps: CAPS, later: p => waitUntil(p.catch(e => console.error(e))),
  async ai({ model, max_completion_tokens, stream_options, prompt_cache_key, ...body }) {
    const answer = await env.AI.run(OFFERED.find(m => m.name === model).cloud, { ...body, max_tokens: max_completion_tokens })
    return body.stream ? new Response(answer.pipeThrough(openAiLines())) : Response.json({ ...answer, model })
  },
}).handle(request)
