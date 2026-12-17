import test from 'node:test'
import assert from 'node:assert/strict'
import {install,Config,apply as applyRef} from './host-observed.js'
import {createTraffic} from './traffic.js'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
test('LLM stream only: preserve exact SDK destination, auth, and unrelated traffic; restore fetch', async t=>{
  const original=globalThis.fetch, calls=[]
  globalThis.fetch=async(input,init)=>{calls.push({url:String(input),headers:new Headers(init.headers),body:JSON.parse(init.body)}); return Response.json({id:'local',type:'message',content:[]})}
  t.after(()=>{globalThis.fetch=original})
  const baseline=globalThis.fetch, hooks={}, conf=Config({upstream:'',port:18431,rules:[{path:'/v1/messages',has:'temperature',filter:'del(.temperature)'}]})
  let cleanup
  const events=[]; install({on:(k,f)=>hooks[k]=f,effect:f=>{cleanup=f()}},conf,e=>events.push(e))
  const Anthropic=require(require.resolve('@anthropic-ai/sdk',{paths:[process.env.DSH_INSTALL_DIR || import.meta.dirname]})).default
  const client=new Anthropic({apiKey:'synthetic',baseURL:'https://original.invalid',maxRetries:0})
  const args={model:'demo',messages:[{role:'user',content:'hello'}],temperature:0,max_tokens:4}
  const stream=hooks['llm/stream']({},()=> (async function*(){yield await client.messages.create(args)})())
  for await(const _ of stream) {}
  await client.messages.create(args)
  assert.equal(calls.length,2); assert.equal(calls[0].url,'https://original.invalid/v1/messages'); assert.equal(calls[0].headers.get('x-api-key'),'synthetic'); assert.ok(!('temperature' in calls[0].body));assert.equal(calls[1].body.temperature,0)
  assert.ok(events.some(e=>e.phase==='transformed' && e.temperatureAfter===false && e.stream===1));assert.ok(events.some(e=>e.phase==='stream-end' && e.fetches===1)); cleanup();assert.equal(globalThis.fetch,baseline)
})

test('apply records a request made inside a model call and serves it through the routes', async t=>{
  const original=globalThis.fetch, hooks={}, calls=[]
  const mock=globalThis.fetch=async(input,init)=>{calls.push(JSON.parse(init.body));return Response.json({id:'local',type:'message',content:[]})}
  t.after(()=>{globalThis.fetch=original})
  // `apply` hands one shared store to the interceptor and to the routes.
  const traffic=createTraffic(mkdtempSync(join(tmpdir(),'mt-'))); let routes
  const ctx={on:(k,f)=>hooks[k]=f,effect:f=>{cleanup=f()},inject(n,f){f({effect:g=>g(),webServer:{register:r=>{if(!r.path.endsWith('/preview'))routes??=r;return ()=>{}}}})},logger:{warn(){}}}
  let cleanup
  applyRef(ctx,Config({mode:'all',rules:[]}),traffic,()=>{})
  for await(const _ of hooks['llm/stream']({sessionId:'s1',provider:'p',model:'demo'},()=> (async function*(){yield await fetch('https://original.invalid/v1/messages',{method:'POST',headers:{'content-type':'application/json'},body:'{"model":"demo-wire","messages":[]}'})})()) ) {}
  await new Promise(done=>setTimeout(done,50))
  const [row]=traffic.list()
  assert.deepEqual([row.model,row.agentModel,row.sessionId,row.provider,row.status,row.mode],['demo-wire','demo','s1','p',200,'all'])
  assert.equal(routes.path,'/api/model-traffic/records')
  cleanup();assert.equal(globalThis.fetch,mock)
})
