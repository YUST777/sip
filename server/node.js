// Runs a handler that takes a Request and gives a Response, as a server on this computer only.
import http from 'node:http'
import { Readable } from 'node:stream'

export const serve = (handle, port, ready) => http.createServer(async (req, res) => {
  const body = !['GET', 'HEAD'].includes(req.method) && { body: Readable.toWeb(req), duplex: 'half' }
  const r = await handle(new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: req.headers, ...body }))
  res.writeHead(r.status, Object.fromEntries(r.headers))
  if (r.body) Readable.fromWeb(r.body).on('error', () => res.destroy()).pipe(res); else res.end()
}).listen(port, '127.0.0.1', ready)
