import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'
import {wrapFetch,watchResponse,redactHeaders} from './index.js'
import {createCapture,createTraffic} from './traffic.js'
import {installRoutes} from './host-observed.js'

const url='https://provider.invalid/v1/messages?beta=1', body='{"model":"demo-x","stream":true,"messages":[{"role":"user","content":"PRIVATE_PROMPT"}]}'
const init={method:'POST',headers:{'content-type':'application/json',authorization:'Bearer PRIVATE_KEY','x-api-key':'PRIVATE_KEY'},body}
const ok=()=>new Response(new ReadableStream({start(c){for(const part of ['data: {"delta":"PRI','VATE_TEXT"} }\n\n','data: [DONE]\n\n']) c.enqueue(new TextEncoder().encode(part));c.close()}}),{status:200,headers:{'content-type':'text/event-stream','set-cookie':'PRIVATE_COOKIE'}})
const sleep=ms=>new Promise(done=>setTimeout(done,ms))
// Resolves once every listed record carries its response body or its error.
async function finished(traffic) {for(let i=0;i<200 && traffic.list().some(r=>traffic.get(r.id).responseBody===undefined && r.error===undefined);i++) await sleep(10)}
async function settled(traffic,count) {for(let i=0;i<100 && traffic.count()<count;i++) await sleep(10)}

test('off records nothing and leaves the response untouched',async()=>{
  const traffic=createTraffic({dir:mkdtempSync(join(tmpdir(),'mt-'))});let mode='off'
  const f=wrapFetch(ok,()=>[],undefined,createCapture(traffic,()=>mode,()=>({call:7,sessionId:'s1'})))
  assert.equal(await (await f(url,init)).text(),'data: {"delta":"PRIVATE_TEXT"} }\n\ndata: [DONE]\n\n')
  await sleep(20);assert.equal(traffic.count(),0)
})
test('errors mode keeps only failures, with redacted headers and both bodies',async()=>{
  const traffic=createTraffic({dir:mkdtempSync(join(tmpdir(),'mt-'))});let status=200
  const f=wrapFetch(()=>status===200?ok():new Response('{"error":{"message":"thinking must be passed back"}}',{status:400}),()=>[],undefined,createCapture(traffic,()=> 'errors',()=>({call:7,sessionId:'s1',provider:'p'})))
  await (await f(url,init)).text();assert.equal(traffic.count(),0)
  status=400;await (await f(url,{...init,headers:{...init.headers,'content-length':String(Buffer.byteLength(body))}})).text();await finished(traffic)
  const list=traffic.list();assert.equal(list.length,1);assert.equal(list[0].status,400);assert.equal(list[0].model,'demo-x');assert.equal(list[0].stream,true)
  assert.equal(list[0].call,7);assert.equal(list[0].sessionId,'s1');assert.equal(list[0].provider,'p');assert.equal(list[0].mode,'errors');assert.equal(list[0].rule,undefined)
  assert.ok(!('requestBody' in list[0]),'summaries carry no body')
  const record=traffic.get(list[0].id)
  assert.equal(record.requestBody,body);assert.match(record.responseBody,/thinking must be passed back/)
  assert.equal(record.requestHeaders.authorization,'[redacted]');assert.equal(record.requestHeaders['x-api-key'],'[redacted]');assert.equal(record.requestHeaders['content-type'],'application/json')
  assert.equal(traffic.list({failures:true}).length,1);assert.equal(traffic.list({sessionId:'other'}).length,0);assert.deepEqual(traffic.sessions(),['s1'])
  traffic.add({mode:'errors',sessionId:'s1',status:500})
  assert.deepEqual(traffic.sessions(),['s1'])
  assert.equal(JSON.stringify(traffic.list()).includes('PRIVATE'),false)
})
test('all mode keeps successful stream text; a reload restores records; clear empties them',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mt-'));const traffic=createTraffic({dir,limit:2})
  const f=wrapFetch(ok,()=>[],undefined,createCapture(traffic,()=> 'all'))
  for(let i=0;i<3;i++) {await (await f(url,init)).text();await finished(traffic)}
  assert.equal(traffic.count(),2);assert.equal(traffic.list().length,2)
  const top=traffic.get(traffic.list()[0].id);assert.equal(top.requestBody,body);assert.equal(top.responseBody,'data: {"delta":"PRIVATE_TEXT"} }\n\ndata: [DONE]\n\n');assert.equal(top.responseTruncated,false)
  const text=readFileSync(join(dir,'traffic.jsonl'),'utf8');assert.equal(new Set(text.trim().split('\n').map(l=>JSON.parse(l).id)).size,3)
  const restored=createTraffic({dir,limit:2});assert.equal(restored.count(),2);assert.equal(restored.list()[0].id,top.id)
  restored.clear();assert.equal(restored.count(),0);assert.deepEqual(readdirSync(dir),[])
  const again=createTraffic({dir});assert.equal(again.count(),0)
})
test('a request is listed as soon as the provider answers, before its stream ends',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mt-'));const traffic=createTraffic({dir});let controller
  const slow=()=>new Response(new ReadableStream({start(c){controller=c;c.enqueue(new TextEncoder().encode('data: first\n\n'))}}),{status:200})
  const f=wrapFetch(slow,()=>[],undefined,createCapture(traffic,()=> 'all',()=>({call:3,sessionId:'s'})))
  const response=await f(url,init);const reader=response.body.getReader();await reader.read()
  await settled(traffic,1)
  assert.equal(traffic.list()[0].call,3);assert.equal(traffic.list()[0].status,200);assert.equal(traffic.get(1).responseBody,undefined)
  controller.enqueue(new TextEncoder().encode('data: second\n\n'));controller.close();for(;;){if((await reader.read()).done)break}
  for(let i=0;i<200 && traffic.get(1).responseBody===undefined;i++) await sleep(10)
  assert.equal(traffic.get(1).responseBody,'data: first\n\ndata: second\n\n');assert.equal(traffic.count(),1)
  assert.match(readFileSync(join(dir,'traffic.jsonl'),'utf8'),/data: second/)
  assert.equal(createTraffic({dir}).get(1).responseBody,'data: first\n\ndata: second\n\n')
})
test('network failures are recorded with the error and no status',async()=>{
  const traffic=createTraffic({dir:mkdtempSync(join(tmpdir(),'mt-'))})
  const f=wrapFetch(async()=>{throw Error('fetch failed: ECONNREFUSED')},()=>[],undefined,createCapture(traffic,()=> 'errors',()=>({call:1})))
  await assert.rejects(f(url,init),/ECONNREFUSED/);await settled(traffic,1)
  const [r]=traffic.list();assert.equal(r.status,undefined);assert.equal(r.error,'fetch failed: ECONNREFUSED');assert.equal(traffic.list({failures:true}).length,1)
})
test('a Request body is mirrored from a clone and a repaired body is what the record shows',async()=>{
  const traffic=createTraffic({dir:mkdtempSync(join(tmpdir(),'mt-'))})
  const sent=[];const f=wrapFetch(async(input,init2)=>{sent.push(init2?.body ?? await input.text());return new Response('{}',{status:500})},()=>[{filter:'del(.stream)'}],undefined,createCapture(traffic,()=> 'errors'))
  const request=new Request(url,{method:'POST',headers:init.headers,body})
  await f(request);await settled(traffic,1)
  assert.equal(request.bodyUsed,false);assert.equal(sent[0].trim(),'{"model":"demo-x","messages":[{"role":"user","content":"PRIVATE_PROMPT"}]}')
  const [r]=traffic.list();assert.equal(r.rule,1);assert.equal(traffic.get(r.id).requestBody,sent[0])
})
test('large request bodies survive capture and reload intact; responses remain capped',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mt-')),traffic=createTraffic({dir})
  const big=JSON.stringify({model:'big',stream:false,messages:[{role:'user',content:'x'.repeat(3*1024*1024)+'末尾'}]})
  const f=wrapFetch(()=>new Response('y'.repeat(1024*1024+10),{status:500}),()=>[],undefined,createCapture(traffic,()=> 'errors'))
  await f(url,{...init,body:big});await settled(traffic,1);await finished(traffic)
  const r=traffic.get(1);assert.ok(r.requestBody===big);assert.equal(r.requestTruncated,false);assert.equal(r.responseTruncated,true);assert.equal(r.model,'big')
  assert.ok(createTraffic({dir}).get(1).requestBody===big)
  const send=wrapFetch(async req=>{await req.text();return new Response('done')},()=>[],undefined,createCapture(traffic,()=> 'all'))
  await send(new Request(url,{...init,body:big}));await settled(traffic,2);await finished(traffic)
  assert.ok(traffic.get(2).requestBody===big);assert.equal(traffic.get(2).responseBody,'done')
  const small=createTraffic({dir,bodyBudget:100})
  assert.equal(small.count(),1);assert.ok(small.get(2).requestBody===big)
  assert.deepEqual(redactHeaders(new Headers({accept:'*/*','x-auth-token':'a','x-trace-id':'t'})),{accept:'*/*','x-auth-token':'[redacted]','x-trace-id':'t'})
})
test('aborting the caller stops the response copy',async()=>{
  const record={};const ctl=new AbortController()
  const response=new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('partial'));setTimeout(()=>ctl.abort(),5)}}),{status:200})
  await watchResponse(response,ctl.signal,record);assert.equal(record.responseBody,'partial')
})
test('routes: owner-only, marker-required JSON; filters, detail and clear',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mt-'));const traffic=createTraffic({dir});let handler,route,clear
  const ctx={inject(names,f){assert.deepEqual(names,['webServer']);const scope={effect:f=>f(),webServer:{register:r=>{if(r.path.endsWith('/clear'))clear=r.handler;else{route=r;handler=r.handler}return ()=>{}}}};return f(scope)}}
  installRoutes(ctx,traffic,()=> 'errors');assert.equal(route.path,'/api/model-traffic/v2/records')
  const call=async(method,url='',headers={},principal='owner')=>{const req=Object.assign(Readable.from([]),{method,url,headers:{host:'dsh.local:7000',...headers}});const out={code:0,headers:{},body:''};
    out.writeHead=(code,h)=>{out.code=code;out.headers=h};out.end=b=>{out.body=b??'';out.writableEnded=true}
    await handler(req,out,{principal:{kind:principal}});return {...out,json:()=>JSON.parse(out.body)}}
  const good={'x-model-traffic-clear':'1'}
  assert.equal((await call('GET','',{},'peer')).code,403)
  assert.equal((await call('GET','',{'x-model-traffic-clear':'0'})).code,403)
  assert.equal((await call('GET','',{...good,'sec-fetch-site':'cross-site'})).code,403)
  assert.equal((await call('POST','',good)).code,405);assert.equal((await call('POST','',good)).headers.allow,'GET')
  // Reads need no marker: the Remote Access gateway forwards custom headers on POST only.
  assert.equal((await call('GET','/api/model-traffic/v2/records',{'sec-fetch-site':'same-origin'})).code,200)
  traffic.add({mode:'errors',time:new Date().toISOString(),sessionId:'a',status:400,requestBody:'{"model":"m1"}'})
  traffic.add({mode:'errors',time:new Date().toISOString(),sessionId:'b',status:200})
  let res=await call('GET','/api/model-traffic/v2/records',good);assert.equal(res.code,200);assert.equal(res.headers['cache-control'],'no-store')
  assert.equal(res.json().mode,'errors');assert.deepEqual(res.json().records.map(r=>r.status),[200,400]);assert.deepEqual(res.json().sessions,['b','a'])
  res=await call('GET','/api/model-traffic/v2/records?sessionId=a&failures=1',good);assert.deepEqual(res.json().records.map(r=>r.sessionId),['a'])
  res=await call('GET','/api/model-traffic/v2/records?id=1',good);assert.equal(res.json().record.requestBody,'{"model":"m1"}')
  assert.equal((await call('GET','/api/model-traffic/v2/records?id=99',good)).code,404)
  assert.equal((await call('DELETE','/api/model-traffic/v2/records',good)).code,405)
  const post=async(headers,principal='owner',url='/api/model-traffic/v2/clear')=>{const req=Object.assign(Readable.from([]),{method:'POST',url,headers:{host:'dsh.local:7000',...headers}});const out={writeHead(c){out.code=c},end(){out.writableEnded=true}};await clear(req,out,{principal:{kind:principal}});return out.code}
  assert.equal(await post({}),403);assert.equal(await post(good,'peer'),403);assert.equal(await post({...good,origin:'https://evil.invalid'}),403)
  assert.equal(await post(good,'owner','/api/model-traffic/v2/clear?all=1'),403)
  assert.equal(traffic.count(),2);assert.equal(await post(good),200);assert.equal(traffic.count(),0)
})
