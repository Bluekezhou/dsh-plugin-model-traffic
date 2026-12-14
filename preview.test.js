import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {EventEmitter} from 'node:events'
import {preview,installPreview} from './preview.js'

const sample = {path:'/v1/messages?beta=1',body:'{"model":"demo","messages":[],"temperature":null}',
  rules:[{model:'other',filter:'error("miss")'},{model:'de*',path:'/v1/messages',has:'temperature',filter:'del(.temperature)'},{filter:'.secret=true'}]}

test('preview exercises first-match and jq with no network, logging or live configuration',async t=>{
  const network=t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected network')})
  const result=await preview(sample)
  assert.equal(result.rule,2);assert.deepEqual(JSON.parse(result.output),{model:'demo',messages:[]})
  for (const [patch,reason] of [[{path:'/v1/models'},'path'],[{rules:[]},'no-rules'],[{body:'{'},'json'],[{body:'{}'},'shape'],
    [{rules:[sample.rules[0]]},'model'],[{body:'{"model":"demo","messages":[]}',rules:[sample.rules[1]]},'field']]) {
    assert.deepEqual(await preview({...sample,...patch}),{reason})
  }
  assert.equal((await preview({...sample,path:'https://other.invalid/v1/messages'})).error,'sample')
  assert.equal((await preview({...sample,rules:[{filter:'-n'}]})).error,'rules')
  for (const filter of ['[.]','.,.','error("PRIVATE")','invalid(']) assert.deepEqual(await preview({...sample,rules:[{filter}]}),{rule:1,error:'jq'})
  assert.equal((await preview({...sample,rules:[{filter:'.x=("a"*140000)'}]})).error,'large')
  assert.equal(network.mock.callCount(),0)
})

test('preview route checks owner, origin, headers and streaming limit; replies are not cached',async()=>{
  let route,disposed=false
  const ctx={inject:(_,f)=>f(ctx),effect:f=>f(),webServer:{register(r){route=r;return ()=>{disposed=true}}}}
  const close=installPreview(ctx)
  assert.equal(route.auth,'required')
  async function run({role='owner',headers={},method='POST',body=JSON.stringify(sample),admitted={principal:{kind:role}}}={}) {
    const req=Object.assign(Readable.from([Buffer.from(body)]),{method,role,headers:{host:'dsh.local:7000',origin:'http://dsh.local:7000','content-type':'application/json','x-request-repair-preview':'1',...headers}})
    const res=Object.assign(new EventEmitter(),{writeHead(status,h){this.status=status;assert.equal(h['cache-control'],'no-store')},end(text){this.data=JSON.parse(text)}})
    await route.handler(req,res,admitted)
    return res
  }
  assert.equal((await run()).data.rule,2)
  assert.equal((await run({role:'guest',admitted:{principal:{kind:'owner'}}})).data.rule,2)
  assert.equal((await run({admitted:{principal:{kind:'guest'}}})).status,403)
  assert.equal((await run({admitted:null})).status,403)
  for (const [options,status] of [[{role:'guest'},403],[{method:'GET'},405],[{headers:{origin:'http://foreign.invalid'}},403],
    [{headers:{'x-request-repair-preview':''}},403],[{headers:{'content-type':'text/plain'}},415],[{body:'{'},400],[{body:'a'.repeat(131073)},413]]) {
    const response=await run(options);assert.equal(response.status,status);assert.deepEqual(response.data,{})
  }
  close();assert.ok(disposed)
})

test('preview reports top-level changes including nested edits, ignoring key order and formatting',async()=>{
  const body='{"model":"demo","messages":[],"temperature":null,"meta":{"a":1,"b":2}}'
  const run=filter=>preview({...sample,body,rules:[{filter}]})
  const result=await run('del(.temperature) | .messages += [{role:"user", content:"sample"}] | .stream=false | .meta={b:2,a:1}')
  assert.deepEqual(result.changes,{added:['stream'],removed:['temperature'],modified:['messages']})
  assert.deepEqual((await run('.')).changes,{added:[],removed:[],modified:[]})
})
