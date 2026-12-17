import {spawn} from 'node:child_process'

const LIMIT = 32 * 1024 * 1024
const inferencePath = /\/(chat\/completions|messages|responses)\/?$/
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const matches = (pattern, value) => pattern == null || (typeof value === 'string' && (pattern.endsWith('*') ? value.startsWith(pattern.slice(0,-1)) : value === pattern))

export function validateRules(rules) {
  if (!Array.isArray(rules)) throw Error('rules must be an array')
  for (const r of rules) {
    if (!object(r) || Object.keys(r).some(k => !['model','path','has','filter'].includes(k)) || typeof r.filter !== 'string' || !r.filter.trim() || r.filter.trimStart().startsWith('-')) throw Error('invalid jq rule')
    for (const k of ['model','path']) if (r[k] != null && (typeof r[k] !== 'string' || !r[k].length || !/^[^*]*\*?$/.test(r[k]))) throw Error(`invalid ${k} pattern`)
    if (r.has != null && (typeof r.has !== 'string' || !r.has.length)) throw Error('invalid has key')
  }
  return rules
}

async function transform(filter, input, signal) {
  signal?.throwIfAborted()
  return new Promise((resolve,reject) => {
    const p = spawn('jq',['-Mc',filter],{cwd:'/',env:{PATH:process.env.PATH,HOME:'/nonexistent'},stdio:['pipe','pipe','ignore']})
    const kill = () => { p.kill('SIGKILL') }
    const timer = setTimeout(kill,3000)
    signal?.addEventListener('abort',kill,{once:true})
    const parts=[]; let size=0
    p.stdout.on('data',c=>{ size+=c.length; if(size>LIMIT) kill(); else parts.push(c) })
    p.once('error',()=>reject(Error('jq could not be started')))
    p.stdin.on('error',()=>{}) // jq can close stdin on compile errors
    p.once('close',code=>{
      clearTimeout(timer); signal?.removeEventListener('abort',kill)
      if(signal?.aborted) return reject(signal.reason)
      if(code!==0 || size>LIMIT) return reject(Error('jq failed or exceeded its limit'))
      const out=Buffer.concat(parts).toString('utf8')
      let parsed
      try {parsed=JSON.parse(out);if (!object(parsed)) throw Error()} catch {return reject(Error('jq must emit exactly one JSON object'))}
      resolve({body:out,temperatureAfter:Object.hasOwn(parsed,'temperature')})
    })
    p.stdin.end(input)
  })
}

// Inspect a tee, never consume the original Request on a rule miss. Do not
// await cancellation of one tee branch: it may wait for the caller's branch.
async function inspectRequest(request, signal) {
  const reader=request.clone().body.getReader(), parts=[]; let size=0
  const cancel=()=>{void reader.cancel().catch(()=>{})}
  signal?.addEventListener('abort',cancel,{once:true})
  try {
    for (;;) {
      signal?.throwIfAborted()
      const {done,value}=await reader.read()
      signal?.throwIfAborted()
      if(done) return Buffer.concat(parts).toString('utf8')
      size+=value.byteLength
      if(size>LIMIT) {cancel();throw Error('model request exceeds 32 MiB')}
      parts.push(value)
    }
  } finally {signal?.removeEventListener('abort',cancel);reader.releaseLock()}
}

// Traffic capture keeps a bounded copy of what went to the provider and what
// came back. Secret-bearing headers never reach the record; bodies are cut at
// CAPTURE_LIMIT characters and flagged instead of failing the request.
export const CAPTURE_LIMIT = 2 * 1024 * 1024, RESPONSE_LIMIT = 1024 * 1024
const SECRET_HEADER = /authorization|api-?key|token|cookie|secret|signature|credential|session|key/i
export function redactHeaders(headers) {
  const out={}
  try {headers?.forEach?.((value,key)=>{out[key]=SECRET_HEADER.test(key)?'[redacted]':value})} catch {}
  return out
}
export function clip(text,field='request') {
  const max=field==='response'?RESPONSE_LIMIT:CAPTURE_LIMIT
  if(typeof text!=='string') return {[field+'Body']:null,[field+'Truncated']:false}
  return text.length<=max ? {[field+'Body']:text,[field+'Truncated']:false} : {[field+'Body']:text.slice(0,max),[field+'Truncated']:true}
}
export function describe(record) {
  if(typeof record.requestBody!=='string') return
  try {const data=JSON.parse(record.requestBody);if(object(data)) {record.model=typeof data.model==='string'?data.model:undefined;record.stream=data.stream===true}} catch {}
}

let sequence=0
// `capture` (optional) is {start(meta), response(response, signal, record), failure(record)}:
// `start` returns a fresh record for a model POST, or null while recording is
// off. The record is complete once `response` or `failure` has returned.
export function wrapFetch(fetchImpl,getRules,report=()=>{},capture=null) {
  return async function fetchWithRepair(input,init) {
    const requestId=++sequence
    const request=input instanceof Request ? input : null
    let url; try {url=new URL(request?.url ?? input)} catch {}
    const endpoint=inferencePath.exec(url?.pathname ?? '')?.[1] ?? 'other'
    // Prefix means anything preceding the recognized protocol suffix, even /v1.
    const hasPrefix=endpoint==='other' ? null : url.pathname.replace(/\/$/,'')!=='/'+endpoint
    function emit(phase,details) {
      try {const result=report({requestId,endpoint,hasPrefix,phase,...details}); if(result?.then) Promise.resolve(result).catch(()=>{})} catch {} // diagnostics cannot break delivery
    }
    const signal=init?.signal === undefined ? request?.signal : init.signal
    const method=(init?.method ?? request?.method ?? 'GET').toUpperCase()
    const headers=new Headers(init?.headers ?? request?.headers)
    // `peek` mirrors the caller's body for the traffic record only. It reads
    // a clone, so the original Request stays readable for delivery.
    let peeked
    const peek=async()=>{
      if(peeked!==undefined) return peeked
      try {
        let raw=init?.body
        if(typeof raw==='string') peeked=raw.slice(0,CAPTURE_LIMIT)
        else if(raw==null && request?.body && !request.bodyUsed && !request.body.locked) {raw=await inspectRequest(request,signal);peeked=raw.slice(0,CAPTURE_LIMIT)}
        else peeked=null
      } catch {peeked=null} // the record simply goes without a body
      return peeked===null?undefined:peeked
    }
    let record=null
    if(capture && method==='POST' && url && ['https:','http:'].includes(url.protocol) && endpoint!=='other') {
      try {record=capture.start({time:new Date().toISOString(),method,url:url.origin+url.pathname,endpoint,requestHeaders:redactHeaders(headers)}) ?? null} catch {record=null}
    }
    const started=record?Date.now():0
    const send=async args=>{
      emit('send',{attempt:1})
      let response
      try {response=await Reflect.apply(fetchImpl,this,args)}
      catch(error) {
        emit('network-error')
        // The body on the wire is the repaired one when a rule ran.
        const sent=args[1]?.body
        if(record) void (typeof sent==='string'?Promise.resolve(clip(sent)):peek())
          .then(body=>Object.assign(record,body),()=>{}).then(()=>{
            record.error=String(error?.message ?? error).slice(0,500);record.durationMs=Date.now()-started
            return capture.failure(record)
          }).catch(()=>{})
        throw error
      }
      const status=response?.status
      emit('response',{status:Number.isInteger(status) && status>=0 && status<=599 ? status : null})
      if(record) {
        record.status=Number.isInteger(status)?status:null;record.durationMs=Date.now()-started
        const sent=args[1]?.body
        void (typeof sent==='string'?Promise.resolve(clip(sent)):peek())
          .then(body=>Object.assign(record,body),()=>{})
          .then(()=>capture.response(response,signal,record)).catch(()=>{})
      }
      return response
    }
    const skip=(reason,details)=>{emit('skip',{reason,...details});return send(arguments)}
    if(method!=='POST') return skip('method')
    if(!url || !['https:','http:'].includes(url.protocol) || endpoint==='other') return skip('path')
    const rules=getRules(), candidates=[]
    for(let i=0;i<rules.length;i++) if(matches(rules[i].path,url.pathname)) candidates.push(i)
    if(!candidates.length) return skip(rules.length?'path':'no-rules')
    if(!/^application\/json\s*(?:;|$)/i.test(headers.get('content-type')??'') || ![null,'identity'].includes(headers.get('content-encoding'))) return skip('encoding')
    if(['content-digest','digest','content-md5','x-amz-content-sha256','signature','signature-input'].some(k=>headers.has(k)) || /^AWS4-/i.test(headers.get('authorization')??'')) return skip('signed')
    let stage='input', chosen
    try {
      signal?.throwIfAborted()
      let raw=init?.body
      if(typeof raw==='string') {if(Buffer.byteLength(raw)>LIMIT) throw Error('model request exceeds 32 MiB')}
      else if(raw==null && request?.body && !request.bodyUsed && !request.body.locked) raw=await inspectRequest(request,signal)
      else return skip('body-type')
      let data; try {data=JSON.parse(raw)} catch {return skip('json')}
      if(!object(data) || typeof data.model!=='string' || !(endpoint==='responses' ? Object.hasOwn(data,'input') || Object.hasOwn(data,'previous_response_id') : Array.isArray(data.messages))) return skip('shape')
      const temperatureBefore=Object.hasOwn(data,'temperature')
      const modelMatches=candidates.filter(i=>matches(rules[i].model,data.model))
      if(!modelMatches.length) return skip('model',{temperatureBefore})
      chosen=modelMatches.find(i=>rules[i].has==null || Object.hasOwn(data,rules[i].has))
      if(chosen===undefined) return skip('field',{temperatureBefore})
      const rule=chosen+1
      if(record) record.rule=rule
      emit('matched',{rule,temperatureBefore});stage='jq'
      const {body,temperatureAfter}=await transform(rules[chosen].filter,raw,signal);signal?.throwIfAborted()
      emit('transformed',{rule,temperatureBefore,temperatureAfter})
      const replacement={...init,body}
      if(headers.has('content-length')) {headers.set('content-length',String(Buffer.byteLength(body)));replacement.headers=headers}
      return send([input,replacement])
    } catch(error) {emit('blocked',{reason:signal?.aborted?'aborted':stage,...(chosen===undefined?{}:{rule:chosen+1})});throw error}
  }
}

// Tee the response and drain the copy in the background: an unread tee branch
// would stall the caller's branch. The caller keeps the original response.
export function watchResponse(response,signal,record) {
  return new Promise(resolve=>{
    let copy
    try {copy=response.clone()} catch {return resolve()}
    record.responseHeaders=redactHeaders(copy.headers)
    if(!copy.body) return resolve()
    const reader=copy.body.getReader(), decoder=new TextDecoder(), parts=[]; let size=0, cut=false
    const end=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve()}
    const cancel=()=>{void reader.cancel().catch(()=>{})}
    const timer=setTimeout(cancel,120_000)
    signal?.addEventListener('abort',cancel,{once:true})
    if(signal?.aborted) cancel()
    ;(async()=>{
      try {
        for(;;) {
          const {done,value}=await reader.read()
          if(done) break
          const text=typeof value==='string'?value:decoder.decode(value,{stream:true})
          if(size+text.length>RESPONSE_LIMIT) {parts.push(text.slice(0,Math.max(0,RESPONSE_LIMIT-size)));cut=true;cancel();break}
          parts.push(text);size+=text.length
        }
      } catch { /* the caller's stream reports transport errors */ }
      finally {Object.assign(record,clip(parts.join(''),'response'));if(cut) record.responseTruncated=true;end()}
    })()
  })
}
