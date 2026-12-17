import test from 'node:test'
import assert from 'node:assert/strict'
import { readUIMessageStream } from 'ai'
import { toMessages, transport } from './talk.js'

const part = p => ({ type: 'message.part.updated', part: { sessionID: 's', messageID: 'm2', ...p } })
const status = (type, sessionID = 's') => ({ type: 'session.status', sessionID, status: { type } })
const edit = state => ({ id: 'p2', type: 'tool', callID: 'c', tool: 'edit', state })
const done = { status: 'completed', input: { filePath: 'a' }, output: 'ok', metadata: { diff: 'D' } }

async function play(events) {
  let hear, off = false; const asked = []
  const t = transport(async (...x) => { asked.push(x) }, run => { hear = run; return () => { off = true } })
  const stream = await t.sendMessages({ chatId: 's', messages: [{ parts: [{ type: 'text', text: 'hi' }] }], body: { folder: '/f', model: 'm', mode: 'ask' } })
  for (const e of events) if (!off) hear(e)
  let last; for await (const m of readUIMessageStream({ stream })) last = m
  assert.ok(off); assert.deepEqual(asked, [['send', '/f', 's', { text: 'hi', model: 'm', mode: 'ask' }]])
  return last
}
test('an answer reads the same live and from the saved chat', async () => {
  const live = await play([
    status('idle'), // late, from the answer before
    { type: 'message.updated', sessionID: 's', info: { id: 'm1', role: 'user' } }, part({ id: 'p0', messageID: 'm1', type: 'text', text: 'hi' }), status('busy'),
    { type: 'message.updated', sessionID: 's', info: { id: 'm2', role: 'assistant' } }, part({ id: 'p1', type: 'text', text: '' }),
    { type: 'message.part.delta', sessionID: 's', messageID: 'm2', partID: 'p1', field: 'text', delta: 'He' },
    { type: 'message.part.delta', sessionID: 'other', messageID: 'm2', partID: 'p1', field: 'text', delta: 'NO' }, status('idle', 'other'),
    { type: 'message.part.delta', sessionID: 's', messageID: 'm2', partID: 'p1', field: 'text', delta: 'llo' }, part({ id: 'p1', type: 'text', text: 'Hello.', time: { end: 1 } }), part({ id: 'p1', type: 'text', text: 'Hello.', time: { end: 1 } }),
    part(edit({ status: 'pending', input: {} })), part(edit({ status: 'running', input: done.input })), part(edit({ status: 'running', input: done.input, metadata: { diff: 'D' } })), part(edit(done)),
    { type: 'session.error', sessionID: 's', error: { name: 'MessageAbortedError' } }, status('idle'),
  ])
  const [user, saved] = toMessages([{ info: { id: 'm1', role: 'user' }, parts: [{ type: 'text', text: 'hi' }, { type: 'text', text: 'hidden', synthetic: true }] },
    { info: { id: 'm2', role: 'assistant' }, parts: [{ type: 'text', text: 'Hello.' }] }, { info: { id: 'm3', role: 'assistant', error: { name: 'MessageAbortedError' } }, parts: [edit(done)] }])
  const seen = m => ({ ...m.metadata, parts: m.parts.map(({ type, text, toolName, state, input, output }) => ({ type, text, toolName, state, input, output: output && { ...output } })) })
  assert.equal(user.parts[0].text, 'hi'); assert.deepEqual(seen(live), seen(saved)); assert.equal(saved.metadata.error, 'Stopped.')
})
test('it ends when OpenCode dies, and when sending fails', async () => {
  assert.equal((await play([status('busy'), part({ id: 'p1', type: 'text', text: 'x' }), { type: 'engine.stopped' }]))?.parts.length ?? 0, 0)
  let off = false; await assert.rejects(transport(async () => { throw new Error('no') }, () => () => { off = true }).sendMessages({ chatId: 's', messages: [{ parts: [] }], body: {} }), /no/); assert.ok(off)
})
