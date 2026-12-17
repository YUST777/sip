// Runs OpenCode in the background and talks to it. It gets its own clean home, so it never touches the person's own OpenCode.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { delimiter, join } from 'node:path'
import { openCodeSetup } from '../src/api.js'
import { OFFERED } from '../src/prices.js'

const EXE = process.platform === 'win32' ? 'opencode.exe' : 'opencode'
/** Apps opened from a menu often get a short PATH, so look in the usual places too. */
const find = () => [...(process.env.PATH ?? '').split(delimiter), join(homedir(), '.opencode/bin'), '/usr/local/bin', '/opt/homebrew/bin'].map(d => join(d, EXE)).find(existsSync)

// Spending and changing things always need a yes. "auto" may change files without asking.
const ask = { edit: 'ask', bash: 'ask', webfetch: 'ask', external_directory: 'ask', sip_sip_pay_api: 'ask' }
const setup = JSON.parse(openCodeSetup(OFFERED))
for (const m of Object.values(setup.provider.sip.models)) m.limit = { context: 200_000, output: 32_000 } // so long chats get shortened in time
const CONFIG = JSON.stringify({
  ...setup, small_model: 'sip/' + OFFERED.at(-1).name, enabled_providers: ['sip'], instructions: [fileURLToPath(new URL('sip.md', import.meta.url))], plugin: [new URL('shell-env.js', import.meta.url).href], share: 'disabled', autoupdate: false, permission: ask, default_agent: 'ask',
  agent: { ask: { mode: 'primary', description: 'Asks before changes', permission: ask }, auto: { mode: 'primary', description: 'Edits files by itself', permission: { ...ask, edit: 'allow' } } },
})
const EVENTS = /^(message\.(updated|removed|part\.(updated|delta|removed))|session\.(created|updated|deleted|status|error)|permission\.(asked|replied)|question\.(asked|replied|rejected))$/

export class Engine {
  constructor(home, tell) { this.home = home; this.tell = tell; this.child = null }

  async start(key) {
    this.stop()
    const exe = find()
    if (!exe) throw new Error('OpenCode isn’t installed. Get it at opencode.ai, then try again.')
    const at = name => join(this.home, name), password = randomBytes(24).toString('base64url')
    mkdirSync(this.home, { recursive: true })
    const own = { XDG_CONFIG_HOME: at('config'), XDG_DATA_HOME: at('data'), XDG_STATE_HOME: at('state') }
    const child = this.child = spawn(exe, ['serve', '--hostname', '127.0.0.1', '--port', '0'], {
      cwd: this.home, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env, ...own, SIP_REAL_ENV: JSON.stringify(Object.fromEntries(Object.keys(own).map(k => [k, process.env[k] ?? '']))),
        SIP_API_KEY: key, OPENCODE_SERVER_PASSWORD: password, OPENCODE_SERVER_USERNAME: 'sip', OPENCODE_CONFIG_CONTENT: CONFIG, OPENCODE_DISABLE_EXTERNAL_SKILLS: '1', OPENCODE_DISABLE_CLAUDE_CODE: '1',
      },
    })
    const url = await new Promise((done, fail) => {
      let said = ''; const slow = setTimeout(() => { child.kill(); fail(new Error('OpenCode took too long to start.')) }, 60_000)
      const read = d => { said = (said + d).slice(-4000); const m = /listening on (http:\/\/127\.0\.0\.1:\d+)/.exec(said); if (m) { clearTimeout(slow); done(m[1]) } }
      child.stdout.on('data', read); child.stderr.on('data', read)
      child.once('error', e => { clearTimeout(slow); fail(e) })
      child.once('exit', () => { clearTimeout(slow); console.error(said); fail(new Error('OpenCode stopped while starting.')) })
    })
    child.once('exit', () => { if (this.child === child) { this.child = null; this.tell({ type: 'engine.stopped' }) } })
    this.url = url; this.headers = { authorization: 'Basic ' + Buffer.from('sip:' + password).toString('base64'), 'content-type': 'application/json' }
    this.listen(child)
  }
  stop() { const child = this.child; this.child = null; child?.kill() }

  async call(method, path, folder, body) {
    if (!this.child) throw new Error('OpenCode isn’t running.')
    const r = await fetch(this.url + path, { method, headers: { ...this.headers, 'x-opencode-directory': encodeURIComponent(folder) }, body: body && JSON.stringify(body) })
    const text = await r.text()
    if (!r.ok) { console.error(method, path, r.status, text.slice(0, 500)); throw new Error('OpenCode couldn’t do that.') }
    return text ? JSON.parse(text) : null
  }

  async listen(child) {
    while (this.child === child) {
      try {
        const r = await fetch(this.url + '/global/event', { headers: this.headers }); let rest = ''
        this.tell({ type: 'engine.ready' })
        for await (const text of r.body.pipeThrough(new TextDecoderStream())) {
          const parts = (rest + text).split('\n\n'); rest = parts.pop()
          for (const part of parts) { const { directory, payload } = JSON.parse(part.replace(/^data: /, '')); if (EVENTS.test(payload?.type)) this.tell({ folder: directory, type: payload.type, ...payload.properties }) }
        }
      } catch (e) { if (this.child === child) console.error(e.message) }
      await new Promise(r => setTimeout(r, 500))
    }
  }
}
