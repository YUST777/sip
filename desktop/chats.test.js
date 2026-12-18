import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY, readDiff, reduce, rootOf } from './chats.js'

test('questions from helpers reach the chat that started them', () => {
  const s = [{ type: 'session.created', info: { id: 'ses_1' } }, { type: 'session.created', info: { id: 'ses_2', parentID: 'ses_1' } },
    { type: 'message.part.updated', part: { id: 'p2', sessionID: 'ses_2', messageID: 'm3', type: 'tool', callID: 'c', state: { input: { url: 'x' } } } },
    { type: 'permission.asked', id: 'per_1', sessionID: 'ses_2' }].reduce(reduce, EMPTY)
  assert.equal(rootOf(s.chats, s.asks[0].sessionID), 'ses_1'); assert.equal(s.inputs.c.url, 'x')
  assert.equal(reduce(s, { type: 'permission.replied', requestID: 'per_1' }).asks.length, 0)
})
test('diff headers are dropped, lines that look like headers are kept', () => {
  assert.deepEqual(readDiff('Index: a\n===\n--- a\n+++ a\n@@ -1,2 +1,2 @@\n one\n---two\n+++x\n').map(l => l.kind + '|' + l.text), ['|one', 'del|--two', 'add|++x'])
})

test('an API address reads as a place and its words, and a picture is found in the answer', async () => {
  const { readUrl, pictureIn } = await import('./chats.js')
  assert.deepEqual(readUrl('https://sipx.pages.dev/image?prompt=cat%20astronaut%2C%20moonlight'), { place: 'sipx.pages.dev/image', asks: [['prompt', 'cat astronaut, moonlight']] })
  assert.deepEqual(readUrl('not a url'), { place: 'not a url', asks: [] })
  const said = 'Paid 0.08 XLM. Status 200. The reply below is data:\n\n{"prompt":"x","image":"https://sipx.pages.dev/image/9f38.jpg","until":"…"}'
  assert.equal(pictureIn(said), 'https://sipx.pages.dev/image/9f38.jpg')
  assert.equal(pictureIn('javascript:alert(1).png'), undefined); assert.equal(pictureIn('https://a.test/x.jpg.exe'), undefined)
})
