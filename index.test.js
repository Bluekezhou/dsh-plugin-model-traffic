import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {once} from 'node:events'
import {wrapFetch,validateRules} from './index.js'

const endpoint='https://example.invalid/v1/messages?beta=3'
const raw='{ "model": "demo-x", "temperature": 0, "messages": [], "metadata":{"temperature":3} }'
const headers={'content-type':'application/json','x-api-key':'fixture','authorization':'Bearer fixture'}
const rule={model:'demo-*',path:'/v1/mess*',has:'temperature',filter:'del(.temperature)'}
const init={method:'POST',headers,body:raw}
const want={model:'demo-x',messages:[],metadata:{temperature:3}}
function recorder(rules=[rule]) {
  const calls=[], response=new Response('mock')
  const f=wrapFetch(function(...args){calls.push(args);return response},()=>rules)
  return {calls,response,f}
}

test('string SDK input: same URL, auth and fetch options; no extra dispatch; response identity',async()=>{
  const {calls,response,f}=recorder([rule,{filter:'error("second")'}]); const options={...init,dispatcher:{name:'sdk'}}
  assert.equal(await f(endpoint,options),response); assert.equal(calls.length,1)
  const [url,opt]=calls[0]; assert.equal(url,endpoint); assert.deepEqual(JSON.parse(opt.body),want)
  assert.equal(opt.headers,headers); assert.equal(opt.dispatcher,options.dispatcher); assert.equal(options.body,raw)
})
test('Request input uses original URL, inbound headers, override body and correct byte length on the wire',async t=>{
  const received=[];const server=http.createServer(async(req,res)=>{const parts=[];for await(const part of req) parts.push(part);received.push({url:req.url,headers:req.headers,raw:Buffer.concat(parts)});res.writeHead(200,{'content-type':'text/event-stream'});res.end('data: [DONE]\n\n')})
  server.listen(0,'127.0.0.1');await once(server,'listening'); t.after(()=>{server.closeAllConnections();return new Promise(done=>server.close(done))})
  const request=new Request(`http://127.0.0.1:${server.address().port}/v1/messages?beta=3`,{...init,headers:{...headers,'content-length':String(Buffer.byteLength(raw))}})
  const res=await wrapFetch(fetch,()=>[rule])(request); assert.equal(await res.text(),'data: [DONE]\n\n');assert.equal(received.length,1)
  const [r]=received;assert.equal(r.url,'/v1/messages?beta=3');assert.equal(r.headers.authorization,headers.authorization);assert.equal(r.headers['x-api-key'],'fixture');assert.equal(+r.headers['content-length'],r.raw.length);assert.deepEqual(JSON.parse(r.raw),want)
})
test('miss leaves Request readable and delegates exact arguments; init overrides take precedence',async()=>{
  const {calls,f}=recorder(); const request=new Request(endpoint,{...init,body:raw.replace('demo-x','other')}); await f(request)
  assert.deepEqual(calls[0],[request]);assert.equal(request.bodyUsed,false);assert.equal(await request.text(),raw.replace('demo-x','other'))
  const original=new Request(endpoint,init);const over={body:raw.replace('demo-x','demo-z')};await f(original,over);assert.equal(JSON.parse(calls[1][1].body).model,'demo-z');assert.equal(calls[1][0],original)
})
test('non inference, malformed, compressed, signed, discovery and nonmatching fields preserve identity',async()=>{
  const {calls,f}=recorder(); for (const [url,opts] of [[endpoint,{...init,body:'{}'}],[endpoint,{...init,body:'bad'}],[endpoint,{...init,body:raw.replace('temperature','top_p')}],[endpoint,{...init,body:raw.replace('messages','events')}],[endpoint,{...init,method:'GET'}],[endpoint,{...init,headers:{...headers,'content-encoding':'gzip'}}],[endpoint,{...init,headers:{...headers,signature:'abc'}}],[endpoint,{...init,headers:{'content-type':'text/plain'}}],['https://example.invalid/v1/models',init]]) {
    await f(url,opts);const [a,b]=calls.pop();assert.equal(a,url);assert.equal(b,opts)
  }
})
test('rules can change between calls, including Responses inputs',async()=>{
  const rules=[];const {calls,f}=recorder(rules);const opts={...init,body:'{"model":"demo-x","input":"hi","temperature":0}'}; const u=endpoint.replace('messages','responses');await f(u,opts);assert.equal(calls[0][1],opts);rules.push({filter:'.temperature=1'});await f(u,opts);assert.equal(JSON.parse(calls[1][1].body).temperature,1)
})
test('invalid/multiple jq output or oversize input never dispatch',async()=>{
  for(const filter of ['1','., .','error("no")']) {const {calls,f}=recorder([{filter}]); await assert.rejects(f(endpoint,init),/jq/);assert.equal(calls.length,0)}
  const {calls,f}=recorder();await assert.rejects(f(endpoint,{...init,body:' '.repeat(32*1024*1024+1)}),/32 MiB/);assert.equal(calls.length,0)
})
test('abort jq before sending, preserving caller abort reason',async()=>{
  const {f,calls}=recorder([{filter:'until(false;.)'}]);const ctl=new AbortController();const reason=new Error('cancelled');const pending=f(endpoint,{...init,signal:ctl.signal});ctl.abort(reason);await assert.rejects(pending,e=>e===reason);assert.equal(calls.length,0)
})
test('validator enforces schema, wildcard placement and rejects jq CLI options',()=>{
  assert.deepEqual(validateRules([rule]),[rule]); for(const rules of [null,[{filter:'   -f'}],[{filter:'.',extra:1}],[{filter:'.',model:'a*b'}]]) assert.throws(()=>validateRules(rules))
})

test('redacted trace includes first matching rule, jq result and the single send status',async()=>{
  const events=[], sentinel='PRIVATE_CANARY', url=`https://${sentinel}.invalid/${sentinel}/v1/messages?q=${sentinel}`
  const opts={...init,headers:{...headers,authorization:`Bearer ${sentinel}`},body:JSON.stringify({model:sentinel,messages:[{content:sentinel}],temperature:null})}
  const f=wrapFetch(()=>new Response(sentinel,{status:400}),()=>[{model:'other',filter:'.'},{filter:'del(.temperature)'}],event=>events.push(event))
  assert.equal((await f(url,opts)).status,400)
  const base={requestId:events[0].requestId,endpoint:'messages',hasPrefix:true}
  assert.deepEqual(events,[{...base,phase:'matched',rule:2,temperatureBefore:true},{...base,phase:'transformed',rule:2,temperatureBefore:true,temperatureAfter:false},{...base,phase:'send',attempt:1},{...base,phase:'response',status:400}]);assert.ok(!JSON.stringify(events).includes(sentinel))
})
test('skips explain path/model/field differences without exposing paths or field names',async()=>{
  const rules=[{path:'/messages',model:'demo-*',has:'PRIVATE_FIELD',filter:'.'}]
  const events=[];const f=wrapFetch(()=>new Response(),()=>rules,e=>events.push(e))
  for(const [path,body,reason,label,prefix] of [['/SECRET/trailing',raw,'path','other',null],['/SECRET/messages',raw,'path','messages',true],['/messages',raw.replace('demo-x','SECRET_MODEL'),'model','messages',false],['/messages',raw,'field','messages',false]]){
    await f('https://example.invalid'+path,{...init,body});assert.deepEqual(events.map(x=>x.phase),['skip','send','response']);assert.equal(events[0].reason,reason);assert.equal(events[0].endpoint,label);assert.equal(events[0].hasPrefix,prefix);assert.doesNotMatch(JSON.stringify(events),/PRIVATE|SECRET/);events.length=0
  }
})
test('network and jq errors recorded separately without text; reporter failures never alter outcome',async()=>{
  const events=[],err=Error('PRIVATE');let sends=0,rules=[{filter:'.'}];const f=wrapFetch(()=>{sends++;throw err},()=>rules,e=>{events.push(e);if(e.phase==='send')return Promise.reject(err);throw err})
  await assert.rejects(f(endpoint,init),e=>e===err);assert.deepEqual(events.map(e=>e.phase),['matched','transformed','send','network-error']);events.length=0
  rules=[{filter:'error("PRIVATE")'}];await assert.rejects(f(endpoint,init));assert.equal(sends,1);assert.deepEqual(events.map(e=>e.phase),['matched','blocked']);assert.equal(events[1].reason,'jq');assert.doesNotMatch(JSON.stringify(events),/PRIVATE/)
})
