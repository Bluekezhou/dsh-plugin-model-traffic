import { AsyncLocalStorage } from 'node:async_hooks'
import { createRequire } from 'node:module'
import { wrapFetch, validateRules } from './index.js?transport=v031'
import { installPreview } from './preview.js'
import { makeRecorder } from './diagnostics.js'
const require = createRequire(import.meta.url)
const z = require(require.resolve('@deepseek-ai/schemastery', {paths: [process.env.DSH_INSTALL_DIR, import.meta.dirname].filter(Boolean)}))
export const Config = z.object({rules: z.array(z.object({model:z.string(),path:z.string(),has:z.string(),filter:z.string().required()})).default([]).volatile()})

export function apply(ctx, config) {
  install(ctx,config,makeRecorder()); installPreview(ctx);
  ctx.inject(['remoteAccessRoutes'], scope => {
    try {
      scope.remoteAccessRoutes.register([
        {method:'POST',path:'/api/request-repair/preview',marker:'x-request-repair-preview'},
      ]);
    } catch { scope.logger?.warn('Remote Access route registration failed for request-repair.'); }
  });
}
export function install(ctx,config,record) {
  validateRules(config.rules.get())
  ctx.on('internal/config', (fiber,next) => {
    const raw=next(); if (fiber===ctx.fiber) validateRules(Config(raw).rules.get()); return raw
  })
  const storage=new AsyncLocalStorage(); let serial=0
  ctx.effect(()=>{
    const original=globalThis.fetch
    const wrapped=wrapFetch(original,()=>config.rules.get(),event=>record({stream:storage.getStore()?.id,...event}))
    let active=true
    function dispatch(...args) {
      const span=active && storage.getStore(); if(span) span.fetches++
      return Reflect.apply(span?wrapped:original,this,args)
    }
    globalThis.fetch=dispatch
    record({phase:'activated',version:'0.3.1',rules:config.rules.get().length})
    return ()=>{active=false; storage.disable(); if(globalThis.fetch===dispatch) globalThis.fetch=original; record({phase:'deactivated'})}
  })
  ctx.on('llm/stream', (_options,next)=>{
    const span={id:++serial,fetches:0}; let ended=false
    const run=fn=>storage.run(span,fn)
    const end=()=>{if(!ended){ended=true;record({stream:span.id,phase:'stream-end',fetches:span.fetches})}}
    record({stream:span.id,phase:'stream-start',rules:config.rules.get().length})
    let source; try {source=run(next)} catch(e){end();throw e}
    return {[Symbol.asyncIterator](){const it=run(()=>source[Symbol.asyncIterator]()); const out={}
      for(const key of ['next','return','throw']) if(it[key]) out[key]=async(...args)=>{
        try {const v=await run(()=>it[key](...args)); if(v.done)end();return v} catch(e){end();throw e}
      };return out}}
  })
}
