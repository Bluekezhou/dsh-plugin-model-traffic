import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const artifact = readFileSync(new URL('./client.js',import.meta.url),'utf8');
const id='dsh-plugin-model-traffic', row='dsh-plugin-request-repair';
function setup(accept=true, fetch) {
  let mount, options, dict, translations, calls=[], ended=false;
  const load = def=>{assert.equal(def.id,id);mount=def.factory(mod=>{assert.equal(mod,'react');return {};});};
  const slots={};
  runInNewContext(artifact,{window:{__ModuleLoader__:{load}},URL,fetch,confirm:()=>true,document:{addEventListener(){},removeEventListener(){},hidden:false}});
  const form={getSnapshot:()=>({revision:7,writable:true,status:'ready'}),subscribe:()=>()=>{ended=true;},async mutate(ops,rev){calls.push([JSON.parse(JSON.stringify(ops)),rev]);if(accept instanceof Error) throw accept;return accept;}};
  mount.apply({effect:f=>f(),locale:{register(ns,d){dict=ns;translations=d;return ()=>{};},bind:()=>k=>k},slots:{inject:(name,f)=>{f();},register:(opts,component)=>{(slots[opts.name]??=[]).push([opts,component]);options??=opts;assert.equal(typeof component,'function');}},configForms:{get:ns=>{assert.equal(ns,row);return form;},describe:()=>({...form,ensure:async()=>{}})}});
  assert.equal(dict,id);assert.equal(options.key,id);assert.equal(options.locale,id);
  assert.deepEqual(slots['plugins.bundle.config'].map(([o])=>o.key),[id]);
  assert.deepEqual([slots.main[0][0].name,slots.main[0][0].key,slots.main[0][0].locale],['main',id,id]);
  assert.deepEqual([slots['sidebar.panellist'][0][0].id,slots['sidebar.panellist'][0][0].label()],[id,'pageTitle']);assert.equal(translations.zh.pageTitle,'模型流量');
  assert.deepEqual(Object.keys(translations.zh).sort(),Object.keys(translations.en).sort());
  return {face: options.inject(),calls,slots,ended:()=>ended,t:k=>translations.zh[k]};
}
test('registers a keyed bundle settings page and reads/subscribes to the host form',()=>{
  const {face,ended}=setup();assert.equal(face.source.getSnapshot().revision,7);
  const off=face.source.subscribe(()=>{});off();assert.equal(ended(),true);
});
const valid = {mode:'errors',rules:[{model:' ',path:'/v1/messages',has:'temperature',filter:' del(.temperature) '}]};
test('saves only rules using the edit revision; a blank model applies to all models',async()=>{
  const {face,calls,t}=setup();await face.saveDraft(valid,7,t);
  assert.deepEqual(calls,[[[{op:'set',path:['mode'],value:'errors'},{op:'set',path:['rules'],value:[{filter:'del(.temperature)',path:'/v1/messages',has:'temperature'}]}],7]]);
});
test('removing the last rule never writes legacy proxy fields; the mode is saved with it',async()=>{
  const {face,calls,t}=setup();await face.saveDraft({mode:'all',upstream:'http://legacy.invalid',port:18431,rules:[]},8,t);
  assert.deepEqual(calls,[[[{op:'set',path:['mode'],value:'all'},{op:'set',path:['rules'],value:[]}],8]]);
});
test('an unknown mode never writes',async()=>{
  const {face,calls,t}=setup();await assert.rejects(()=>face.saveDraft({mode:'everything',rules:[]},8,t),/主机未接受/);assert.equal(calls.length,0);
});
test('the traffic page is a root page that polls records with the marker',async()=>{
  const sent=[];
  const h=(type,props,...children)=>typeof type==='function'?type(props):{type,props,children};
  const hooks=()=>({useState:v=>[typeof v==='function'?v():v,()=>{}],useEffect:f=>f(),useSyncExternalStore:(sub,get)=>get()});
  const slots={},form={getSnapshot:()=>({revision:7,writable:true,status:'ready'}),mutate:async()=>true};
  const ctx={effect:f=>f(),locale:{register(){return ()=>{}},bind:()=>k=>k},slots:{inject:(n,f)=>f(),register:(opts,component)=>{(slots[opts.name]??=[]).push([opts,component]);}},configForms:{get:()=>form,describe:()=>form}};
  let mount2;runInNewContext(artifact,{window:{__ModuleLoader__:{load:def=>{mount2=def.factory(name=>({...hooks(),createElement:h}))}}},URL,confirm:()=>true,
    setInterval:()=>0,clearInterval(){},document:{addEventListener(){},removeEventListener(){},hidden:false},
    fetch:async(url,init)=>{sent.push([url,init]);return {ok:true,status:200,json:async()=>({mode:'errors',records:[],sessions:['s1']})};}});
  mount2.apply(ctx);
  const props=slots.main[0][0].inject();assert.deepEqual(Object.keys(props).sort(),['form','sessions','t']);
  const tree=slots.main[0][1](props);
  await new Promise(done=>setImmediate(done));
  assert.equal(tree.type,'main');assert.equal(tree.props.className,'dsh-mt');
  assert.deepEqual(sent.map(([url])=>url),['/api/model-traffic/records?sessionId=']);
  assert.equal(sent[0][1].headers['x-model-traffic'],'1');assert.equal(sent[0][1].credentials,'same-origin');
});
test('config page typography follows the native settings fields through the --dsw-font-* tokens',()=>{
  assert.match(artifact,/\.dsh-rr\{font:var\(--dsw-font-s-14\)/);
  assert.match(artifact,/\.dsh-rr h3\{font:var\(--dsw-font-s-strong-14\)\}\.dsh-rr h4\{font:var\(--dsw-font-s-strong-14\)\}/);
  assert.match(artifact,/\.dsh-rr :is\(legend,label\)\{font:var\(--dsw-font-xs-strong-13\)\}/);
  assert.match(artifact,/\.dsh-rr :is\(input,textarea,button\)\{font:var\(--dsw-font-xs-13\)\}/);
  assert.match(artifact,/\.dsh-rr small\{font:var\(--dsw-font-xxs-12\)/);
  assert.match(artifact,/\.dsh-rr p\[role=alert\]\{color:var\(--dsw-alias-state-error-primary\)\}/);
  assert.doesNotMatch(artifact,/sans-serif|monospace/);
  // The loading state and the ready form both carry the sheet, so the tokens apply from the first paint.
  assert.match(artifact,/h\('section',\{className:'dsh-rr'\},h\('style',null,css\)/);
  assert.match(artifact,/h\('form',\{className:'dsh-rr',style:style\.layout,onSubmit:save\},h\('style',null,css\)/);
});
test('manual preview sends normalized draft and sample only; never mutates even on local validation failure',async()=>{
  const sent=[];
  const {face,calls,t}=setup(true,async(url,init)=>{sent.push({url,init});return {ok:true,json:async()=>({rule:1,output:'{}'})};});
  assert.equal((await face.testDraft(valid,'/v1/messages','{}',t)).rule,1);
  assert.equal(sent[0].url,'/api/model-traffic/preview');
  assert.equal(sent[0].init.headers['x-model-traffic-preview'],'1');
  assert.deepEqual(JSON.parse(sent[0].init.body),{rules:[{filter:'del(.temperature)',path:'/v1/messages',has:'temperature'}],path:'/v1/messages',body:'{}'});
  assert.ok((await face.testDraft({rules:[{filter:'-n'}]},'/x','{}',t)).validation);
  assert.equal(sent.length,1);assert.deepEqual(calls,[]);
});
