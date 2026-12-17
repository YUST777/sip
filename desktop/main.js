// The Sip desktop app: a window for coding with an AI. OpenCode does the work, and a Sip key pays for it.
import { BrowserWindow, app, dialog, ipcMain, safeStorage, shell } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { API, codeOf } from '../src/api.js'
import { OFFERED } from '../src/prices.js'
import { Engine } from './engine.js'
import { approved, newKey } from './signin.js'

app.setName('Sip')
if (!app.requestSingleInstanceLock()) app.quit()
const at = name => join(app.getPath('userData'), name), PAGE = pathToFileURL(join(import.meta.dirname, '../dist-desktop/index.html')).href
const SITE = process.env.SIP_SITE ?? 'https://sipx.pages.dev'
let win = null
const tell = event => { if (win && !win.isDestroyed()) win.webContents.send('event', event) }

// ---------- What stays on this computer ----------
const saved = () => { try { return JSON.parse(readFileSync(at('sip.json'), 'utf8')) } catch { return { folders: [] } } }
const save = change => writeFileSync(at('sip.json'), JSON.stringify({ ...saved(), ...change }), { mode: 0o600 })
let unsaved = null // when this computer has no safe place for it, the key only lives until the app closes
const readKey = () => { if (unsaved) return unsaved; try { return safeStorage.decryptString(readFileSync(at('key'))) } catch { return null } }

const engine = new Engine(at('opencode'), tell)
let starting = null
const start = () => starting ??= engine.start(readKey()).finally(() => { starting = null })

async function balance(key) {
  const r = await fetch(API + '/balance', { headers: { authorization: 'Bearer ' + key } }).catch(() => { throw new Error(app.isPackaged ? 'Can’t reach a Sip server on this computer. Ours isn’t public yet. How to run your own: github.com/YUST777/sip' : 'The Sip server isn’t running. Start it with: npm run server') })
  const data = await r.json(); if (!r.ok) throw Object.assign(new Error(data.error.message), { status: r.status })
  return data
}

async function keep(key) {
  if (safeStorage.isEncryptionAvailable()) writeFileSync(at('key'), safeStorage.encryptString(key), { mode: 0o600 }); else unsaved = key
  await start()
}
let pending = null // the key that waits for a yes in the browser
const askBrowser = () => shell.openExternal(SITE + '/app/connect#' + pending.id) // after the #, so it never reaches a server

// ---------- What the window may ask for ----------
const ID = /^[a-z]{3}_\w+$/
const id = x => { if (!ID.test(x)) throw new Error('Wrong id.'); return x }
const folder = x => { if (!saved().folders.includes(x)) throw new Error('Open that folder first.'); return x }
const DO = {
  async hello() { const key = readKey(); if (key && !engine.child) await start(); return { key: !!key, site: SITE + '/app', folders: saved().folders.filter(existsSync) } },
  async setKey(key) {
    await balance(String(key)) // only keep a key that works
    await keep(key)
  },
  /** Opens the browser and returns the code to compare. */
  async signIn() {
    const mine = newKey()
    await balance(mine.key).catch(e => { if (e.status !== 401) throw e }) // without a server there is nothing to sign in to
    pending = mine; await askBrowser(); return codeOf(mine.id)
  },
  /** True once the person said yes in the browser. */
  async signedIn() {
    const mine = pending; if (!mine || !await approved(() => balance(mine.key), () => pending === mine)) return false
    pending = null; await keep(mine.key); win?.show(); return true
  },
  openAgain() { if (pending) return askBrowser() },
  stopSignIn() { pending = null },
  forgetKey() { engine.stop(); unsaved = null; rmSync(at('key'), { force: true }) },
  balance: () => balance(readKey()),
  async openFolder() {
    const { filePaths: [path] } = await dialog.showOpenDialog(win, { title: 'Open a project', properties: ['openDirectory', 'createDirectory'] })
    if (path) save({ folders: [path, ...saved().folders.filter(f => f !== path)].slice(0, 12) })
    return path ?? null
  },
  closeFolder(path) { save({ folders: saved().folders.filter(f => f !== path) }) },
  chats: path => engine.call('GET', '/session?roots=true&limit=30&directory=' + encodeURIComponent(folder(path)), path),
  newChat: path => engine.call('POST', '/session', folder(path), {}),
  messages: (path, chat) => engine.call('GET', `/session/${id(chat)}/message`, folder(path)),
  send(path, chat, { text, model, mode }) {
    if (!OFFERED.some(m => m.name === model) || !['ask', 'auto', 'plan'].includes(mode)) throw new Error('Pick a model and a mode.')
    return engine.call('POST', `/session/${id(chat)}/prompt_async`, folder(path), { agent: mode, model: { providerID: 'sip', modelID: model }, parts: [{ type: 'text', text: String(text) }] })
  },
  stop: (path, chat) => engine.call('POST', `/session/${id(chat)}/abort`, folder(path)),
  remove: (path, chat) => engine.call('DELETE', `/session/${id(chat)}`, folder(path)),
  allow(path, request, reply) { if (!['once', 'always', 'reject'].includes(reply)) throw new Error('Wrong answer.'); return engine.call('POST', `/permission/${id(request)}/reply`, folder(path), { reply }) },
  answer: (path, request, answers) => engine.call('POST', `/question/${id(request)}/${answers ? 'reply' : 'reject'}`, folder(path), answers ? { answers } : {}),
}
ipcMain.handle('do', async (e, name, input) => {
  if (e.senderFrame?.url.split('#')[0] !== PAGE || !Object.hasOwn(DO, name)) throw new Error('Not allowed.')
  try { return { ok: await DO[name](...input) } } catch (error) { console.error(name, error.message); return { error: error.message } } // Electron adds noise to thrown errors
})

function open() {
  win = new BrowserWindow({
    width: 1240, height: 820, minWidth: 720, minHeight: 520, backgroundColor: '#fafdff', title: 'Sip', autoHideMenuBar: true, icon: join(import.meta.dirname, 'icon.png'),
    webPreferences: { preload: join(import.meta.dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  win.webContents.session.setPermissionRequestHandler((_, what, done) => done(what === 'clipboard-sanitized-write'))
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url) || url.startsWith(SITE + '/')) shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', e => e.preventDefault()) // an AI's link must not replace the app
  win.loadURL(PAGE)
}
app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus() })
app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => engine.stop())
app.whenReady().then(open)
