import test from 'node:test'
import assert from 'node:assert/strict'
import {install,Config} from './host-observed.js'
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
