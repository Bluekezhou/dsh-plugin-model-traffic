import {isDeepStrictEqual} from 'node:util'
import {validateRules, wrapFetch} from './index.js?transport=v031'

const limit = 128 * 1024
const base = 'https://preview.invalid'

// Use the actual interceptor, but terminate delivery in memory. Never use the
// Host fetch, stream recorder, live configuration or a caller-supplied URL.
export async function preview({path, body, rules}, signal) {
  if (typeof path !== 'string' || !path.startsWith('/') || /[\\#\s\x00-\x1f]/.test(path) || path.startsWith('//') || typeof body !== 'string') return {error:'sample'}
  try { validateRules(rules) } catch { return {error:'rules'} }
  let rule, reason
  const simulate = wrapFetch((_,init) => init.body, () => rules, event => {
    if (event.phase === 'matched') rule = event.rule
    if (event.phase === 'skip') reason = event.reason
  })
  try {
    const output = await simulate(base + path, {method:'POST',headers:{'content-type':'application/json'},body,signal})
    if (reason) return {reason}
    if (Buffer.byteLength(output) > limit) return {rule,error:'large'}
    const before = JSON.parse(body), after = JSON.parse(output)
    const changes = {
      added:Object.keys(after).filter(k=>!Object.hasOwn(before,k)),
      removed:Object.keys(before).filter(k=>!Object.hasOwn(after,k)),
      modified:Object.keys(before).filter(k=>Object.hasOwn(after,k) && !isDeepStrictEqual(before[k],after[k])),
    }
    return {rule,output,changes}
  } catch { return {rule,error:'jq'} }
}

function sameOrigin(headers) {
  try {
    const url = new URL(headers.origin)
    return ['https:','http:'].includes(url.protocol) && url.origin === headers.origin &&
      new URL(`${url.protocol}//${headers.host}`).origin === url.origin &&
      [undefined,'same-origin'].includes(headers['sec-fetch-site']) && headers['x-request-repair-preview'] === '1'
  } catch { return false }
}

export function installPreview(ctx) {
  return ctx.inject(['webServer','connection'], scope => scope.effect(() => {
    let running, stopped = false
    const dispose = scope.webServer.register({kind:'exact', path:'/api/request-repair/preview', async handler(req,res) {
      function reply(status, data = {}) {
        if (res.destroyed || res.writableEnded) return
        res.writeHead(status, {'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff',
          ...(status === 413 && {connection:'close'}), ...(status === 405 && {allow:'POST'})})
        res.end(JSON.stringify(data))
      }
      try {
        const {peer,rejection} = scope.connection.admit(req)
        if (rejection || peer?.principal?.kind !== 'owner') return reply(rejection === 401 ? 401 : 403)
        if (req.method !== 'POST') return reply(405)
        if (!sameOrigin(req.headers)) return reply(403)
        if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415)
        if (Number(req.headers['content-length']) > limit) return reply(413)
        const chunks = []; let size = 0
        for await (const chunk of req.iterator({destroyOnReturn:false})) {
          size += chunk.length
          if (size > limit) return reply(413)
          chunks.push(chunk)
        }
        const input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (!input || typeof input !== 'object' || Array.isArray(input)) return reply(400)
        if (stopped || res.destroyed) return reply(503)
        if (running) return reply(429)
        const controller = running = new AbortController()
        const cancel = () => controller.abort()
        res.once('close', cancel)
        try { reply(200, await preview(input,controller.signal)) }
        finally { res.off('close',cancel); running = null }
      } catch { reply(400) }
    }})
    return () => { stopped = true; running?.abort(); dispose() }
  }))
}
