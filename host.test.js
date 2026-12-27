import test from 'node:test'
import assert from 'node:assert/strict'
import {install,Config,apply as applyRef} from './host-observed.js'
import {createTraffic} from './traffic.js'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
test('off without rules uses original fetch untouched; same stream can enable repair and capture independently', async t=>{
  const original=globalThis.fetch, hooks={}, events=[], sent=[], captured=[]
  const direct=Promise.resolve(Response.json({}))
  const receiver={}
  globalThis.fetch=function(input,init){sent.push([this,input,init]);return direct}
  let mode='off',rules=[]
  const config={mode:{get:()=>mode},rules:{get:()=>rules}}
  t.after(()=>{globalThis.fetch=original})
  const saved=Promise.withResolvers()
  install({on:(k,f)=>hooks[k]=f,effect:run=>t.after(run())},config,e=>events.push(e),{
    add:r=>captured.push(r),touch:()=>saved.resolve()
  })
  const url='https://test.invalid/v1/messages'
  const init={method:'POST',headers:{'content-type':'application/json'},body:'{"model":"test","messages":[],"temperature":1}'}
  const stream=fn=>hooks['llm/stream']({sessionId:'s'},fn)
  const untouched={get headers(){throw Error('must not inspect headers')}}
  for await(const _ of stream(async function*(){
    assert.equal(fetch.call(receiver,url,untouched),direct)
    yield 1
  })){}
  assert.deepEqual(events.map(e=>e.phase),['activated'])
  assert.equal(sent[0][0],receiver); assert.equal(sent[0][2],untouched)
  for await(const _ of stream(async function*(){
    assert.equal(fetch(url,init),direct)
    rules=[{filter:'del(.temperature)'}]
    await fetch(url,init)
    assert.equal(JSON.parse(sent.at(-1)[2].body).temperature,undefined)
    assert.equal(captured.length,0)
    rules=[];mode='all'
    await fetch(url,init)
    await saved.promise
    assert.equal(captured.length,1)
    assert.equal(captured[0].sessionId,'s')
    assert.equal(captured[0].requestBody,init.body)
    mode='off';assert.equal(fetch(url,init),direct)
    yield 1
  })){}
  assert.equal(events.filter(e=>e.phase==='stream-start').length,1)
  assert.equal(events.at(-1).fetches,2)
})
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
  const traffic=createTraffic({dir:mkdtempSync(join(tmpdir(),'mt-'))})
  const routes=new Map(), disposers=[]
  const ctx={on:(k,f)=>hooks[k]=f,effect:f=>{disposers.push(f())},
    inject([name],f){if(name==='webServer') f(this)},
    webServer:{register(r){assert.ok(!routes.has(r.path));routes.set(r.path,r);return ()=>routes.delete(r.path)}}}
  function cleanup(){while(disposers.length)disposers.pop()();assert.equal(routes.size,0)}
  async function read(query){
    const path='/api/model-traffic/v2/records'
    let result
    await routes.get(path).handler({method:'GET',url:path+query,headers:{}},
      {writeHead(code){assert.equal(code,200)},end(body){result=JSON.parse(body)}},{principal:{kind:'owner'}})
    return result
  }
  applyRef(ctx,Config({mode:'all'}),createTraffic({dir:mkdtempSync(join(tmpdir(),'mt-'))}),()=>{})
  assert.equal((await read('?sessionId=')).records.length,0)
  cleanup()
  applyRef(ctx,Config({mode:'all',rules:[]}),traffic,()=>{})
  for await(const _ of hooks['llm/stream']({sessionId:'s1',provider:'p',model:'demo'},()=> (async function*(){yield await fetch('https://original.invalid/v1/messages',{method:'POST',headers:{'content-type':'application/json'},body:'{"model":"demo-wire","messages":[]}'})})()) ) {}
  await new Promise(done=>setTimeout(done,50))
  const [row]=(await read('?sessionId=')).records
  assert.deepEqual([row.model,row.agentModel,row.sessionId,row.provider,row.status,row.mode],['demo-wire','demo','s1','p',200,'all'])
  const {record}=await read('?id='+row.id)
  assert.equal(JSON.parse(record.requestBody).model,row.model)
  assert.equal(JSON.parse(record.responseBody).id,'local')
  cleanup();assert.equal(globalThis.fetch,mock)
})
