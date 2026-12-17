// Stands in for a real AI in `npm run demo`, so nobody needs an AI key to try Sip. It always says the same thing.
// The token numbers are a rough count of the text. Everything after it (price, limit, charge on Stellar) is the real code.
import http from 'node:http'

const SAYS = 'This is the practice AI, not a real one. Your key paid for this answer on Stellar testnet.'
const tokens = text => Math.ceil(text.length / 4)

export const practiceAI = port => http.createServer(async (req, res) => {
  let text = ''; for await (const part of req) text += part
  const { model, messages, stream } = JSON.parse(text)
  const usage = { prompt_tokens: tokens(JSON.stringify(messages)), completion_tokens: tokens(SAYS) }
  if (!stream) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ model, choices: [{ index: 0, message: { role: 'assistant', content: SAYS }, finish_reason: 'stop' }], usage })) }
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  for (const word of SAYS.split(/(?<= )/)) res.write(`data: ${JSON.stringify({ model, choices: [{ index: 0, delta: { content: word } }] })}\n\n`)
  res.end(`data: ${JSON.stringify({ model, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage })}\n\ndata: [DONE]\n\n`)
}).listen(port, '127.0.0.1')
