import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const artifact = readFileSync(new URL('./client.js',import.meta.url),'utf8');
const id='dsh-plugin-request-repair';
function setup(accept=true, fetch) {
  let mount, options, dict, translations, calls=[], ended=false;
  const load = def=>{assert.equal(def.id,id);mount=def.factory(mod=>{assert.equal(mod,'react');return {};});};
  runInNewContext(artifact,{window:{__ModuleLoader__:{load}},URL,fetch});
  const form={getSnapshot:()=>({revision:7,writable:true,status:'ready'}),subscribe:()=>()=>{ended=true;},async mutate(ops,rev){calls.push([JSON.parse(JSON.stringify(ops)),rev]);if(accept instanceof Error) throw accept;return accept;}};
  mount.apply({effect:f=>f(),locale:{register(ns,d){dict=ns;translations=d;return ()=>{};}},slots:{inject:(name,f)=>{assert.equal(name,'plugins.bundle.config');f();},register:(opts,component)=>{options=opts;assert.equal(typeof component,'function');}},configForms:{get:ns=>{assert.equal(ns,id);return form;},describe:()=>({...form,ensure:async()=>{}})}});
  assert.equal(dict,id);assert.equal(options.key,id);assert.equal(options.locale,id);
  assert.deepEqual(Object.keys(translations.zh).sort(),Object.keys(translations.en).sort());
  return {face: options.inject(),calls,ended:()=>ended,t:k=>translations.zh[k]};
}
test('registers a keyed bundle settings page and reads/subscribes to the host form',()=>{
  const {face,ended}=setup();assert.equal(face.source.getSnapshot().revision,7);
  const off=face.source.subscribe(()=>{});off();assert.equal(ended(),true);
});
const valid = {rules:[{model:' ',path:'/v1/messages',has:'temperature',filter:' del(.temperature) '}]};
test('saves only rules using the edit revision; a blank model applies to all models',async()=>{
  const {face,calls,t}=setup();await face.saveDraft(valid,7,t);
  assert.deepEqual(calls,[[[{op:'set',path:['rules'],value:[{filter:'del(.temperature)',path:'/v1/messages',has:'temperature'}]}],7]]);
});
test('removing the last rule never writes legacy proxy fields',async()=>{
  const {face,calls,t}=setup();await face.saveDraft({upstream:'http://legacy.invalid',port:18431,rules:[]},8,t);
  assert.deepEqual(calls,[[[{op:'set',path:['rules'],value:[]}],8]]);
});
test('invalid rules never write',async()=>{
  const {face,calls,t}=setup();for(const bad of [{rules:[{filter:' '}]},{rules:[{filter:'-n'}]},{rules:[{model:'a*b',filter:'.'}]}]) {
    await assert.rejects(()=>face.saveDraft({...valid,...bad},3,t));
  }assert.equal(calls.length,0);
});
test('host refusal and transport errors reach the caller',async()=>{
  for(const [value,pattern] of [[false,/主机未接受/],[Error('offline'),/offline/]]) {
    const {face,t}=setup(value);await assert.rejects(()=>face.saveDraft(valid,3,t),pattern);
  }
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
  assert.equal(sent[0].url,'/api/request-repair/preview');
  assert.equal(sent[0].init.headers['x-request-repair-preview'],'1');
  assert.deepEqual(JSON.parse(sent[0].init.body),{rules:[{filter:'del(.temperature)',path:'/v1/messages',has:'temperature'}],path:'/v1/messages',body:'{}'});
  assert.ok((await face.testDraft({rules:[{filter:'-n'}]},'/x','{}',t)).validation);
  assert.equal(sent.length,1);assert.deepEqual(calls,[]);
});
