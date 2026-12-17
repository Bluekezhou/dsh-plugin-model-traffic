import {mkdirSync,statSync,renameSync,openSync,closeSync,writeSync,readFileSync,unlinkSync,constants} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {clip,describe,redactHeaders,watchResponse} from './index.js?transport=v031'

export const MODES = ['off','errors','all']
const FILE = 'traffic.jsonl'
// Fields of a finished record that identify it without carrying any body.
const SUMMARY = ['id','time','sessionId','call','provider','agentModel','reasoningEffort','purpose','mode','method','url','endpoint','model','stream','rule','status','error','durationMs','requestTruncated','responseTruncated']
export const MAX_FILE = 32 * 1024 * 1024

// Model requests, newest last. A record is added once the provider has
// answered (status and headers known) and updated in place when its response
// body has been read, so the page lists a request while it is still streaming.
// The newest `limit` records stay in memory and are appended to one rotating
// JSON Lines file, so the page shows what happened before a restart as well.
// Nothing here can throw into delivery.
export function createTraffic({dir = join(homedir(),'.dsh','model-traffic'),limit = 200} = {}) {
  const records=[], path=join(dir,FILE); let seq=0
  try {
    mkdirSync(dir,{recursive:true,mode:0o700})
    for(const name of [path+'.1',path]) {
      let text; try {text=readFileSync(name,'utf8')} catch {continue}
      const byId=new Map(records.map(r=>[r.id,r]))
      for(const line of text.split('\n')) {
        if(!line) continue
        // A later line with the same id is the finished version of an earlier one.
        try {const r=JSON.parse(line);if(!(r?.id>0)) continue;if(r.id>seq) seq=r.id;if(byId.has(r.id)) records[records.indexOf(byId.get(r.id))]=r;else records.push(r)
        byId.set(r.id,r)} catch { /* a torn last line follows a crash; drop it */ }
      }
    }
    if(records.length>limit) records.splice(0,records.length-limit)
  } catch { /* memory-only when the directory is unusable */ }
    function persist(record) {
    try {
      mkdirSync(dir,{recursive:true,mode:0o700})
      if((statSync(path,{throwIfNoEntry:false})?.size ?? 0)>MAX_FILE) renameSync(path,path+'.1')
      const line=JSON.stringify(record)+'\n'
      const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_APPEND|constants.O_NOFOLLOW,0o600)
      try {writeSync(fd,line)} finally {closeSync(fd)}
    } catch { /* Diagnostics must never change the request outcome. */ }
  }
  function add(record) {
    if(MODES.indexOf(record.mode)<0) return
    describe(record)
    record.id=++seq
    records.push(record)
    while(records.length>limit) records.shift()
    persist(record)
  }
  const summary=r=>Object.fromEntries(SUMMARY.filter(k=>r[k]!==undefined).map(k=>[k,r[k]]))
  return {
    add,
    touch(record) {if(records.includes(record)) persist(record)},
    list({sessionId,failures}={}) {
      const out=[]
      for(let i=records.length-1;i>=0;i--) {
        const r=records[i]
        if(sessionId && r.sessionId!==sessionId) continue
        if(failures && !failed(r)) continue
        out.push(summary(r))
      }
      return out
    },
    get: id => records.find(r=>r.id===id) ?? null,
    sessions() {
      const out=[]; const seen=new Set()
      for(let i=records.length-1;i>=0;i--) {const r=records[i];if(r.sessionId && !seen.has(r.sessionId)) {seen.add(r.sessionId);out.push(r.sessionId)}}
      return out
    },
    clear() {records.length=0;for(const name of [path,path+'.1']) {try {unlinkSync(name)} catch {}}},
    count: () => records.length,
  }
}

export const failed = r => r.error!=null || r.status===null || r.status>=400

// `mode` and `context` are read per request, so a mode change applies to the
// next request without recomposing the plugin.
export function createCapture(traffic,mode,context=()=>({})) {
  return {
    start(meta) {return mode()==='off' ? null : {...meta,mode:mode(),...context()}},
    async response(response,signal,record) {
      // Success bodies are kept only in "all" mode; failures always keep theirs.
      record.responseHeaders=redactHeaders(response?.headers)
      traffic.add(record)
      if(record.mode==='all' || (response?.status??500)>=400) {await watchResponse(response,signal,record);traffic.touch(record)}
    },
    async failure(record) {traffic.add(record)},
  }
}
