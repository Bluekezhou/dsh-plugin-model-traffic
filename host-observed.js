import { AsyncLocalStorage } from 'node:async_hooks'
import { createRequire } from 'node:module'
import { wrapFetch, validateRules } from './index.js?transport=v031'
import { installPreview } from './preview.js'
import { makeRecorder } from './diagnostics.js'
import { MODES, createCapture, createTraffic } from './traffic.js'
const require = createRequire(import.meta.url)
const z = require(require.resolve('@deepseek-ai/schemastery', {paths: [process.env.DSH_INSTALL_DIR, import.meta.dirname].filter(Boolean)}))
export const Config = z.object({
  // off: no record. errors: requests the provider rejected or that never reached it. all: every model request.
  mode:z.union(MODES.map(v=>z.const(v))).default('errors').volatile(),
  rules: z.array(z.object({model:z.string(),path:z.string(),has:z.string(),filter:z.string().required()})).default([]).volatile(),
})

export function apply(ctx, config, traffic=createTraffic(), record=makeRecorder()) {
  install(ctx,config,record,traffic); installPreview(ctx); installRoutes(ctx,traffic,()=>config.mode.get(),record)
  // Remote Access forwards a marker only on a POST whose exact path is registered here.
  ctx.inject(['remoteAccessRoutes'], scope => {
    try {
      scope.remoteAccessRoutes.register([
        {method:'POST',path:BASE+'/preview',marker:'x-model-traffic-preview'},
        {method:'POST',path:CLEAR,marker:MARKER},
      ]);
    } catch { scope.logger?.warn('Remote Access route registration failed for model-traffic.'); }
  })
}
export function install(ctx,config,record,traffic=null) {
  validateRules(config.rules.get())
  ctx.on('internal/config', (fiber,next) => {
    const raw=next(); if (fiber===ctx.fiber) validateRules(Config(raw).rules.get()); return raw
  })
  const storage=new AsyncLocalStorage(); let serial=0
  const capture=createCapture(traffic,()=>MODES.includes(config.mode.get())?config.mode.get():'off',()=>storage.getStore() ?? {})
  // Keep the stream context for live configuration changes, but only start a
  // diagnostic span when there is actual capture or repair work to do.
  function observe(span) {
    if(config.mode.get()==='off' && !config.rules.get().length) return false
    if(!span.call) {
      span.call=++serial
      record({stream:span.call,phase:'stream-start',rules:config.rules.get().length})
    }
    return true
  }
  ctx.effect(()=>{
    const original=globalThis.fetch
    const wrapped=wrapFetch(original,()=>config.rules.get(),event=>record({stream:storage.getStore()?.call,...event}),traffic?capture:null)
    let active=true
    function dispatch() {
      const span=active && storage.getStore()
      if(!span || !observe(span)) return Reflect.apply(original,this,arguments)
      span.fetches++
      return Reflect.apply(wrapped,this,arguments)
    }
    globalThis.fetch=dispatch
    record({phase:'activated',version:'0.4.4',rules:config.rules.get().length})
    return ()=>{active=false; storage.disable(); if(globalThis.fetch===dispatch) globalThis.fetch=original; record({phase:'deactivated'})}
  })
  ctx.on('llm/stream', (options,next)=>{
    // `call` ties the requests of one model call together; the other fields name who made it.
    const span={fetches:0,sessionId:options?.sessionId,provider:options?.provider,agentModel:options?.model,
      ...(options?.reasoningEffort?{reasoningEffort:options.reasoningEffort}:{}),...(options?.purpose?{purpose:options.purpose}:{})}; let ended=false
    const run=fn=>storage.run(span,fn)
    const end=()=>{if(!ended && span.call){ended=true;record({stream:span.call,phase:'stream-end',fetches:span.fetches})}}
    observe(span)
    let source; try {source=run(next)} catch(e){end();throw e}
    return {[Symbol.asyncIterator](){const it=run(()=>source[Symbol.asyncIterator]()); const out={}
      for(const key of ['next','return','throw']) if(it[key]) out[key]=async(...args)=>{
        try {const v=await run(()=>it[key](...args)); if(v.done)end();return v} catch(e){end();throw e}
      };return out}}
  })
}

// Owner-only, same-origin JSON for the traffic page. Writes carry the plugin's
// marker header, which Remote Access checks before forwarding; reads do not,
// because the Remote Access gateway forwards custom headers on POST only and
// allows no DELETE, so clearing is a POST.
// Old hosts may still own the unversioned paths until the next restart.
export const MARKER = 'x-model-traffic-clear', BASE = '/api/model-traffic', RECORDS = BASE+'/v2/records', CLEAR = BASE+'/v2/clear'
function trusted(req) {
  try {
    if(req.headers[MARKER]!==undefined && req.headers[MARKER]!=='1') return false
    if(req.method!=='GET' && req.headers[MARKER]!=='1') return false
    if(!(req.headers['sec-fetch-site']===undefined || req.headers['sec-fetch-site']==='same-origin')) return false
    if(req.headers.origin===undefined) return true
    const url=new URL(req.headers.origin)
    return ['https:','http:'].includes(url.protocol) && url.origin===req.headers.origin && new URL(`${url.protocol}//${req.headers.host}`).origin===url.origin
  } catch {return false}
}
export function installRoutes(ctx,traffic,currentMode=()=>undefined,log=()=>{}) {
  return ctx.inject(['webServer'], scope => {
    let firstRead=true
    scope.effect(()=>scope.webServer.register({kind:'exact', path:RECORDS, auth:'required', async handler(req,res,admitted) {
      function reply(status, data = {}) {
        if (res.destroyed || res.writableEnded) return
        res.writeHead(status, {'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff',...(status===405 && {allow:'GET'})})
        res.end(status===204?'':JSON.stringify(data))
      }
      try {
        if (admitted?.principal?.kind !== 'owner') return reply(403)
        if (!trusted(req)) return reply(403)
        const url=new URL(req.url ?? '/','http://invalid.invalid')
        if (req.method === 'GET') {
          const sessionId=url.searchParams.get('sessionId') || undefined
          if (url.searchParams.has('id')) {
            const id=Number(url.searchParams.get('id'))
            const record=Number.isSafeInteger(id)?traffic.get(id):null
            return record?reply(200,{record}):reply(404)
          }
          const records=traffic.list({sessionId,failures:url.searchParams.get('failures')==='1'})
          if(firstRead){firstRead=false;log({phase:'first-list',count:records.length})}
          return reply(200,{mode:currentMode(),records,sessions:traffic.sessions()})
        }
        return reply(405)
      } catch { reply(400) }
    }}))
    scope.effect(()=>scope.webServer.register({kind:'exact', path:CLEAR, auth:'required', async handler(req,res,admitted) {
      const url=new URL(req.url ?? '/','http://invalid.invalid')
      const deny=()=>{if(!res.destroyed && !res.writableEnded){res.writeHead(req.method==='POST'?403:405,{...(req.method==='POST'?{}:{allow:'POST'}),'cache-control':'no-store'});res.end('{}')}}
      if(req.method!=='POST' || url.search || admitted?.principal?.kind!=='owner' || !trusted(req)) return deny()
      traffic.clear();if(!res.destroyed && !res.writableEnded){res.writeHead(200,{'cache-control':'no-store','content-type':'application/json'});res.end('{}')}
    }}))
    log({phase:'routes-ready',count:traffic.count()})
  })
}
