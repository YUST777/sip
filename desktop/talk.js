// Connects OpenCode to Vercel's AI SDK: OpenCode's events go in, the SDK's message stream comes out.
const why = error => error.name === 'MessageAbortedError' ? 'Stopped.' : error.data?.message ?? 'Something went wrong.'
const result = state => ({ text: state.output ?? state.metadata?.output, diff: state.metadata?.diff })

/** Reads the events of one chat until its answer is done. Gives each event's chunks, and whether that was the end. */
export function reader(chat) {
  const roles = {}, texts = {}, tools = {}; let begun = false
  const text = (p, full) => {
    const t = texts[p.id] ??= { sent: null, over: false }, out = []
    if (t.over) return out
    if (t.sent === null) { if (!full) return out; t.sent = ''; out.push({ type: 'text-start', id: p.id }) }
    if (full.length > t.sent.length) { out.push({ type: 'text-delta', id: p.id, delta: full.slice(t.sent.length) }); t.sent = full }
    return out
  }
  const tool = p => {
    const { status, input, error } = p.state, t = tools[p.callID] ??= { step: 0, seen: '' }, about = { toolCallId: p.callID, toolName: p.tool, dynamic: true }, out = []
    if (t.step === 0) { t.step = 1; out.push({ type: 'tool-input-start', ...about }) }
    if (status === 'pending' || t.step === 3) return out
    if (t.step === 1) { t.step = 2; out.push({ type: 'tool-input-available', ...about, input }) }
    const output = result(p.state), seen = JSON.stringify(output)
    if (status === 'completed') out.push({ type: 'tool-output-available', toolCallId: p.callID, dynamic: true, output })
    else if (status === 'error') out.push({ type: 'tool-output-error', toolCallId: p.callID, dynamic: true, errorText: error })
    else if (seen !== '{}' && seen !== t.seen) { t.seen = seen; out.push({ type: 'tool-output-available', toolCallId: p.callID, dynamic: true, output, preliminary: true }) } // still running
    if (status !== 'running') t.step = 3
    return out
  }
  const read = e => {
    switch (e.type) {
      case 'message.updated': roles[e.info.id] = e.info.role; return []
      case 'message.part.delta': { const t = texts[e.partID]; return roles[e.messageID] === 'assistant' && t && e.field === 'text' ? text({ id: e.partID }, (t.sent ?? '') + e.delta) : [] }
      case 'message.part.updated': {
        const p = e.part; if (roles[p.messageID] !== 'assistant') return []
        if (p.type === 'tool') return tool(p)
        if (p.type !== 'text') return []
        const out = text(p, p.text)
        if (p.time?.end && texts[p.id].sent !== null && !texts[p.id].over) { texts[p.id].over = true; out.push({ type: 'text-end', id: p.id }) }
        return out
      }
      case 'session.error': return [{ type: 'message-metadata', messageMetadata: { error: why(e.error) } }]
      default: return []
    }
  }
  return e => {
    if (e.type === 'engine.ready' || e.type === 'engine.stopped') return { chunks: [], done: true } // we may have missed something, so the app reads the chat again
    if ((e.sessionID ?? e.part?.sessionID) !== chat) return { chunks: [], done: false }
    const working = e.type === 'session.status' && e.status.type !== 'idle'
    const chunks = read(e); if (!begun && (working || chunks.length)) { begun = true; chunks.unshift({ type: 'start' }) }
    return { chunks, done: begun && e.type === 'session.status' && !working } // an "idle" before it began belongs to the answer before
  }
}

/** The SDK's "transport": how a message gets to OpenCode, and how the answer comes back. */
export const transport = (run, on) => ({
  async sendMessages({ chatId, messages, body: { folder, model, mode } }) {
    const read = reader(chatId); let off = () => {}
    const stream = new ReadableStream({
      start(out) { off = on(e => { const { chunks, done } = read(e); chunks.forEach(c => out.enqueue(c)); if (done) { off(); out.close() } }) },
      cancel: () => off(),
    })
    try { await run('send', folder, chatId, { text: messages.at(-1).parts.map(p => p.text).join('\n'), model, mode }) } catch (e) { off(); throw e }
    return stream
  },
  reconnectToStream: async () => null,
})

/** A saved chat as SDK messages. OpenCode keeps every step as its own message, the SDK wants one per answer. */
export function toMessages(list) {
  const all = []
  for (const { info, parts } of list) {
    if (info.role === 'user') {
      const text = parts.filter(p => p.type === 'text' && !p.synthetic).map(p => p.text).join('\n')
      if (text) all.push({ id: info.id, role: 'user', parts: [{ type: 'text', text }] }); continue
    }
    let last = all.at(-1); if (last?.role !== 'assistant') all.push(last = { id: info.id, role: 'assistant', parts: [] })
    for (const p of parts) {
      if (p.type === 'text' && p.text) last.parts.push({ type: 'text', text: p.text, state: 'done' })
      if (p.type !== 'tool') continue
      const { status, input, error } = p.state, about = { type: 'dynamic-tool', toolName: p.tool, toolCallId: p.callID, input }
      last.parts.push(status === 'completed' ? { ...about, state: 'output-available', output: result(p.state) } : status === 'error' ? { ...about, state: 'output-error', errorText: error } : { ...about, state: 'input-available' })
    }
    if (info.error) last.metadata = { error: why(info.error) }
  }
  return all
}
