import assert from 'node:assert/strict'
import test from 'node:test'
import { makeShop, memoryKeep, practiceDrawing } from './picture.js'

test('no picture before payment, a full day says so first, and links only open real pictures', async () => {
  const keep = memoryKeep(), shop = makeShop('GBZKJLOLTOSKD2T2VFPNTBXPA7ZYBBLQS3EE464WJRPZSXCMC5PIFWLL', { draw: async p => practiceDrawing(p), keep, most: 1 })
  assert.equal((await shop(new Request('http://shop.test/elsewhere'))).status, 404)
  assert.equal((await shop(new Request('http://shop.test/image/' + 'a'.repeat(32) + '.jpg'))).status, 404)
  await keep.save('b'.repeat(32), practiceDrawing('x<y>'))
  const saved = await shop(new Request('http://shop.test/image/' + 'b'.repeat(32) + '.svg'))
  assert.equal(saved.headers.get('content-type'), 'image/svg+xml'); assert.doesNotMatch(await saved.text(), /x<y>/) // no markup from the words
  assert.equal((await shop(new Request('http://shop.test/image?prompt=a+cat'))).status, 429) // the one picture of the day is made
})
