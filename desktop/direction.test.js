import test from 'node:test'
import assert from 'node:assert/strict'
import { dirOf, direction } from './direction.js'

test('each text picks its direction', () => {
  for (const text of ['أنا Sip، شغّال حاليًا على مودل GPT-6.2 Sol.', 'Sip شغّال حاليًا', '`App.jsx` جاهز', 'שלום עולם', 'سلام، حال شما چطور است؟', 'یہ اردو ہے', 'ދިވެހި', '𞤀𞤣𞤤𞤢𞤥']) assert.equal(dirOf(text), 'rtl', text)
  for (const text of ['Hello.', 'سلام means hello in Arabic', '你好', 'Привет', 'नमस्ते', '안녕하세요']) assert.equal(dirOf(text), 'ltr', text)
  assert.equal(dirOf('123 + 4'), undefined); assert.equal(dirOf(undefined), undefined)
})
test('code never turns around', () => {
  const text = value => ({ type: 'text', value }), tree = { children: [{ type: 'element', tagName: 'pre', children: [text('// مرحبا')] }, { type: 'element', tagName: 'ul', children: [{ type: 'element', tagName: 'li', children: [text('مرحبا')] }] }] }
  direction()(tree); assert.deepEqual(tree.children.map(n => n.properties.dir), ['ltr', 'rtl'])
})
