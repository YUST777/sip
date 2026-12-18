// The list of chats, which ones are working, and what is being asked. The messages themselves are in talk.js.
export const EMPTY = { chats: {}, busy: {}, asks: [], inputs: {} }

const without = (o, k) => { const { [k]: _, ...rest } = o; return rest }

export function reduce(s, e) {
  switch (e.type) {
    case 'chats': return { ...s, chats: { ...Object.fromEntries(Object.entries(s.chats).filter(([, c]) => c.directory !== e.folder)), ...Object.fromEntries(e.list.map(c => [c.id, c])) } }
    case 'engine.stopped': return { ...s, busy: {}, asks: [] }
    case 'session.created': case 'session.updated': return { ...s, chats: { ...s.chats, [e.info.id]: e.info } }
    case 'session.deleted': return { ...s, chats: without(s.chats, e.info.id), asks: s.asks.filter(a => a.sessionID !== e.info.id) }
    case 'session.status': return { ...s, busy: e.status.type === 'idle' ? without(s.busy, e.sessionID) : { ...s.busy, [e.sessionID]: e.status.type === 'retry' ? e.status.message : 'busy' } }
    case 'message.part.updated': return e.part.type === 'tool' ? { ...s, inputs: { ...s.inputs, [e.part.callID]: e.part.state.input } } : s
    case 'permission.asked': case 'question.asked': return { ...s, asks: [...s.asks.filter(a => a.id !== e.id), e] }
    case 'permission.replied': case 'question.replied': case 'question.rejected': return { ...s, asks: s.asks.filter(a => a.id !== e.requestID) }
    default: return s
  }
}
/** A helper's question belongs to the chat that started the helper. */
export const rootOf = (chats, id) => { while (chats[id]?.parentID) id = chats[id].parentID; return id }

/** A unified diff to [{ kind, text }], without its headers. */
export function readDiff(text = '') {
  let inside = false; const lines = []
  for (const line of text.split('\n')) {
    if (/^(Index: |diff )/.test(line)) inside = false
    else if (line.startsWith('@@')) { if (lines.length) lines.push({ kind: 'gap', text: '' }); inside = true }
    else if (inside && /^[ +-]/.test(line)) lines.push({ kind: line[0] === '+' ? 'add' : line[0] === '-' ? 'del' : '', text: line.slice(1) })
  }
  return lines
}

/** An API address as people read it: { place: 'sipx.pages.dev/image', asks: [['prompt', 'a cat on the moon']] }. */
export function readUrl(text = '') {
  try {
    const u = new URL(text)
    return { place: u.host + (u.pathname === '/' ? '' : u.pathname), asks: [...u.searchParams] }
  } catch { return { place: text, asks: [] } }
}

/** The first picture link in what an API answered, or undefined. Only http and https, so nothing else loads. */
export const pictureIn = text => /https?:\/\/[^\s"'<>\\]+\.(?:jpe?g|png|webp|gif|svg)(?=[\s"'<>\\]|$)/i.exec(text ?? '')?.[0]
