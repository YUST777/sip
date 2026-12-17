import assert from 'node:assert/strict'
import test from 'node:test'
import { check, openAiLines } from './cloud.js'

test('agents can only open public names', () => {
  for (const bad of ['http://example.com', 'https://127.0.0.1/', 'https://[::1]/', 'https://2130706433/', 'https://localhost/', 'https://a.internal/', 'https://me:pw@example.com', 'https://example.com:8443/', 'nope']) assert.equal(check(bad), null, bad)
  assert.ok(check('https://api.example.com/weather?city=Cairo'))
})
test('Cloudflare’s last line turns into one that OpenAI tools know, however it is cut', async () => {
  const text = 'data: {"id":"a","model":"m","choices":[{"delta":{"content":"hé"}}],"p":"x"}\n\ndata: {"response":"","usage":{"prompt_tokens":3}}\n\ndata: [DONE]\n\n', bytes = new TextEncoder().encode(text)
  for (const size of [1, 9, 1000]) {
    const cut = new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size)); c.close() } })
    const lines = (await new Response(cut.pipeThrough(openAiLines())).text()).split('\n').filter(Boolean)
    assert.equal(lines.length, 3); assert.equal(JSON.parse(lines[0].slice(5)).choices[0].delta.content, 'hé')
    assert.deepEqual(JSON.parse(lines[1].slice(5)), { id: 'a', object: 'chat.completion.chunk', model: 'm', choices: [], usage: { prompt_tokens: 3 } }); assert.equal(lines[2], 'data: [DONE]')
  }
})
