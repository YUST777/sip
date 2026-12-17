import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { stroops } from './sip.js'

const sip = (...args) => spawnSync(process.execPath, ['cli/sip.js', ...args], { encoding: 'utf8', env: { ...process.env, SIP_HOME: mkdtempSync(join(tmpdir(), 'sip-')) } })

test('amounts are exact', () => {
  assert.equal(stroops('0.1'), 1_000_000n); assert.equal(stroops('5'), 50_000_000n); assert.equal(stroops('0.0000001'), 1n)
  for (const bad of ['', '-1', '1e3', '0', '0.00000001', undefined]) assert.throws(() => stroops(bad))
})
test('help works, and errors are JSON with exit code 1 when an agent asks for JSON', () => {
  assert.match(sip('--help').stdout, /sip deposit/)
  for (const args of [['deposit', '5'], ['nope'], ['constructor'], ['ask', 'hi'], ['--what']]) {
    const r = sip(...args, '--json'); assert.equal(r.status, 1, args.join()); assert.ok(JSON.parse(r.stderr).error)
  }
})
