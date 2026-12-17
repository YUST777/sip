// Fetches a URL that an agent chose. It must never reach this computer or its network, so private addresses are blocked.
import { lookup } from 'node:dns'
import { BlockList, isIP } from 'node:net'
import { Agent, fetch } from 'undici'

const blocked = new BlockList(), MAX_REPLY = 200_000
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) blocked.addSubnet(net, bits, 'ipv4')
const open6 = new BlockList(), tunnels = new BlockList()
open6.addSubnet('2000::', 3, 'ipv6')
tunnels.addSubnet('2002::', 16, 'ipv6'); tunnels.addSubnet('2001::', 32, 'ipv6')

/** True only for addresses on the public internet. */
export function isPublic(ip) {
  if (isIP(ip) === 4) return !blocked.check(ip, 'ipv4')
  return isIP(ip) === 6 && open6.check(ip, 'ipv6') && !tunnels.check(ip, 'ipv6')
}

// Checked at the moment of connecting, so a name can't point somewhere else after the check.
const guarded = new Agent({ connect: { lookup: (host, options, done) => lookup(host, { ...options, all: true }, (error, list) => {
  if (error) return done(error)
  if (!list.length || !list.every(a => isPublic(a.address))) return done(new Error('That address is private.'))
  options.all ? done(null, list) : done(null, list[0].address, list[0].family)
}) } })

/** `local` is one origin on this computer that is allowed, for the demo shop. */
export function checkUrl(text, local) {
  const url = URL.parse(text)
  if (!url || url.username || url.password) return null
  if (local && url.origin === local) return url
  const host = url.hostname.replace(/^\[|\]$/g, '')
  return url.protocol === 'https:' && (!isIP(host) || isPublic(host)) ? url : null
}

export async function safeFetch(url, options, local) {
  const r = await fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(60_000), dispatcher: url.origin === local ? undefined : guarded })
  const parts = []; let size = 0
  for await (const part of r.body ?? []) { size += part.length; if (size > MAX_REPLY) break; parts.push(part) }
  return { status: r.status, header: name => r.headers.get(name), text: Buffer.concat(parts).toString() + (size > MAX_REPLY ? '\n[cut, the rest was too long]' : '') }
}
